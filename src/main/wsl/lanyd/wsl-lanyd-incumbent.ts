/** E1: open a temporary bridge for incumbent census before activation. Unproven state is unverifiable, never zero; WSL has no standing deploy tunnel. */
import { pairedRuntimeConnectionFromOffer } from '../../../shared/remote-runtime/pairing/paired-runtime-connection'
import { parsePairingCode } from '../../../shared/remote-runtime/pairing/pairing'
import type { PairingOffer } from '../../../shared/remote-runtime/pairing/mobile-relay-pairing-offer'
import { LANYD_MANAGED_REMOTE_PORT } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import {
  type LanydTerminalCensus,
  UNVERIFIABLE_LANYD_TERMINAL_CENSUS
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { ServeReadiness } from '../../server/serve-readiness'
import { probeActiveLanydReadiness } from '../../managed-server/activation/lanyd-active-readiness'
import { lanydBoundPort } from '../../managed-server/lifecycle/lanyd-managed-bound-port'
import { managedLanydInstallDir } from '../../managed-server/lifecycle/lanyd-managed-runtime-context'
import { wakeStoppedManagedLanyd } from '../../managed-server/lifecycle/lanyd-managed-wake'
import type { LanydRemoteContext } from '../../managed-server/install/lanyd-remote-context'
import {
  slotProvenStopped,
  type LanydSlotOptions
} from '../../managed-server/activation/lanyd-recovery-slot'
import { errorMessage } from '../../../shared/errors/error-message'
import { readRemoteLanydBuildHash } from '../../managed-server/install/lanyd-remote-build-hash'
import {
  requestLanydTerminalCensus,
  type LanydTerminalCensusRequestOptions
} from '../../managed-server/lifecycle/lanyd-terminal-census-client'
import { updateTerminalCounts } from '../../managed-server/activation/lanyd-fenced-stop'
import { tunneledLanydPairingCode } from '../../managed-server/lifecycle/lanyd-tunneled-pairing'
import type { StartedPortForward } from '../../ssh/port-forwarding/ssh-port-forward-provider'
import type { LanydHostTransport } from '../../managed-server/install/lanyd-host-transport'
import type { WslLanydHostTarget } from './wsl-lanyd-host-target'
import { listenWslLanydStdioBridge } from './wsl-lanyd-stdio-bridge'
import { sliceAtCodeUnitLimit } from '../../../shared/text/surrogate-safe-text-slice'

export type WslLanydIncumbent = {
  census: LanydTerminalCensus
  /** The incumbent's proven readiness; null when it could not be started or proven. */
  readiness: ServeReadiness | null
  /** Recount without wake and close terminal admission before activation stops the incumbent; unreadable never means zero. */
  recount: (admissionFenceId?: string) => Promise<LanydTerminalCensus>
  /** Reopens the admission `recount` closed, when the incumbent keeps running. */
  releaseAdmission: (admissionFenceId?: string) => Promise<void>
}

type IncumbentArgs = {
  context: LanydRemoteContext<WslLanydHostTarget>
  slot: LanydSlotOptions
  /** This desktop's enrolled pairing; null before its first pairing. */
  paired?: PairingOffer | null
  /** The staged candidate, whose runtime can read owner records if the incumbent's broke (#52171). */
  candidateVersion?: string
}

const UNREADABLE: WslLanydIncumbent = {
  census: UNVERIFIABLE_LANYD_TERMINAL_CENSUS,
  readiness: null,
  recount: async () => UNVERIFIABLE_LANYD_TERMINAL_CENSUS,
  releaseAdmission: async () => {}
}

/** An incumbent never woken has no daemon to ask; say which check stopped it, not that the daemon was silent. */
function unreadableBecause(because: string): WslLanydIncumbent {
  const census = {
    ...UNVERIFIABLE_LANYD_TERMINAL_CENSUS,
    unansweredBecause: because
  }
  return { ...UNREADABLE, census, recount: async () => census }
}

function wakeBlockedReason(
  wake: Awaited<ReturnType<typeof wakeStoppedManagedLanyd>>,
  version: string
): string | null {
  if (wake.outcome === 'unverifiable') {
    return (
      `Lany Agent could not tell whether lanyd ${version} is still running on the host: its PID ` +
      'check was inconclusive, or another process still runs that build.'
    )
  }
  if (wake.outcome === 'fenced') {
    return 'Another launch or update holds the activation lock on the host.'
  }
  return wake.outcome === 'recovery-refused' ? wake.reason : null
}

export type WslLanydIncumbentDependencies = {
  wake: typeof wakeStoppedManagedLanyd
  probe: typeof probeActiveLanydReadiness
  readBuildHash: typeof readRemoteLanydBuildHash
  listen: (
    transport: LanydHostTransport,
    remotePort: number,
    target: WslLanydHostTarget
  ) => Promise<StartedPortForward>
  census: typeof requestLanydTerminalCensus
  provenStopped: typeof slotProvenStopped
}

const DEFAULT_DEPENDENCIES: WslLanydIncumbentDependencies = {
  wake: wakeStoppedManagedLanyd,
  probe: probeActiveLanydReadiness,
  readBuildHash: readRemoteLanydBuildHash,
  listen: (transport, remotePort, target) =>
    listenWslLanydStdioBridge(transport, {
      environmentId: target.id,
      distro: target.distro,
      remotePort,
      localPort: 0,
      label: `Lany Agent server in WSL: ${target.label} (update check)`
    }),
  census: requestLanydTerminalCensus,
  provenStopped: slotProvenStopped
}

/** Wake reboot/idle-stopped incumbent, census its daemon, then close the temporary bridge before returning. */
export async function readWslLanydIncumbent(
  args: IncumbentArgs,
  dependencies: WslLanydIncumbentDependencies = DEFAULT_DEPENDENCIES
): Promise<WslLanydIncumbent> {
  const record = args.context.activationRecord
  const activatedAt = record.activatedAt ? Date.parse(record.activatedAt) : Number.NaN
  if (!record.active || !Number.isFinite(activatedAt) || activatedAt < 0) {
    return UNREADABLE
  }
  let readiness: ServeReadiness
  try {
    const wake = await dependencies.wake(args.slot)
    if (wake.outcome === 'started') {
      readiness = wake.readiness
    } else if (wake.outcome === 'serving') {
      const remoteInstallDir = managedLanydInstallDir(args.context, record.active)
      readiness = await dependencies.probe(
        { ...args.slot, remoteInstallDir },
        {
          buildHash: await dependencies.readBuildHash(args.slot, remoteInstallDir),
          fullVersion: record.active
        }
      )
    } else {
      const because = wakeBlockedReason(wake, record.active)
      return because ? unreadableBecause(because) : UNREADABLE
    }
  } catch (error) {
    return await stoppedIncumbent(args, record.active, error, dependencies)
  }
  const counts = updateTerminalCounts((options) =>
    countIncumbentTerminals(args, readiness, activatedAt, dependencies, options)
  )
  return {
    census: await counts.countFirst(),
    readiness,
    recount: counts.recountCensus,
    releaseAdmission: counts.releaseIncumbentAdmission
  }
}

/** A failed wake may leave the incumbent proven dead (#52171); then only daemons, which the candidate probes, can hold terminals. */
async function stoppedIncumbent(
  args: IncumbentArgs,
  version: string,
  error: unknown,
  dependencies: WslLanydIncumbentDependencies
): Promise<WslLanydIncumbent> {
  const remoteDir = managedLanydInstallDir(args.context, version)
  // A live data-root owner (e.g. lanyd_instance_lock_held) means the incumbent survived its PID record.
  const fallback = args.candidateVersion
    ? [managedLanydInstallDir(args.context, args.candidateVersion)]
    : []
  const provenStopped = (): Promise<boolean> =>
    dependencies.provenStopped(args.slot, remoteDir, fallback)
  try {
    if (!(await provenStopped())) {
      return UNREADABLE
    }
  } catch {
    return UNREADABLE
  }
  const census: LanydTerminalCensus = {
    ...UNVERIFIABLE_LANYD_TERMINAL_CENSUS,
    inProcessSessions: 0,
    incumbentStopped: true,
    unansweredBecause: `lanyd ${version} is not running and could not be started: ${launchFailureSummary(error)}`
  }
  return {
    census,
    readiness: null,
    // The activation recounts under its fence; another client may have started the slot since.
    recount: async () =>
      (await provenStopped().catch(() => false)) ? census : UNVERIFIABLE_LANYD_TERMINAL_CENSUS,
    releaseAdmission: async () => {}
  }
}

const LAUNCH_FAILURE_SUMMARY_MAX_CHARS = 240

/** The deferral reason reaches the UI; keep the first line, never the appended lanyd.log tail. */
export function launchFailureSummary(error: unknown): string {
  const first = errorMessage(error).split(/\r?\n/u)[0]?.trim() ?? ''
  return first.length > LAUNCH_FAILURE_SUMMARY_MAX_CHARS
    ? `${sliceAtCodeUnitLimit(first, LAUNCH_FAILURE_SUMMARY_MAX_CHARS - 1)}…`
    : first
}

async function countIncumbentTerminals(
  args: IncumbentArgs,
  readiness: ServeReadiness,
  activatedAt: number,
  dependencies: WslLanydIncumbentDependencies,
  options: LanydTerminalCensusRequestOptions
): Promise<LanydTerminalCensus> {
  let forward: StartedPortForward | null = null
  try {
    forward = await dependencies.listen(
      args.slot.conn,
      lanydBoundPort(readiness) ?? LANYD_MANAGED_REMOTE_PORT,
      args.context.target
    )
    // Use enrolled grants; startup offers would enroll a fresh device on every census.
    const offer = parsePairingCode(
      tunneledLanydPairingCode(readiness, forward.entry.localPort, args.paired)
    )
    if (!offer) {
      return UNVERIFIABLE_LANYD_TERMINAL_CENSUS
    }
    return await dependencies.census(
      pairedRuntimeConnectionFromOffer(offer),
      activatedAt,
      undefined,
      options
    )
  } catch {
    return UNVERIFIABLE_LANYD_TERMINAL_CENSUS
  } finally {
    await forward?.close().catch(() => {})
  }
}
