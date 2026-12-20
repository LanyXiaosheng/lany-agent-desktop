/** Only positive host evidence proves slot exit. Unanswered probes stay unverifiable and never authorize starting a second slot. */
import type { ServeReadiness } from '../../server/serve-readiness'
import type { LanydActivationExpectation } from './lanyd-activation-gate'
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'
import { LANYD_INSTALL_MODEL } from '../install/remote-install-model'
import { computeRemoteInstallDir } from '../install/remote-versioned-install'
import { readRemoteLanydBuildHash } from '../install/lanyd-remote-build-hash'
import {
  launchLanydSlotAndAwaitReadiness,
  LanydActiveReadinessError,
  LanydLaunchReadinessError,
  probeActiveLanydReadiness
} from './lanyd-active-readiness'
import {
  lanydLivenessProbeCommand,
  lanydLivenessProvenExited,
  parseLanydLiveness,
  type LanydLiveness
} from '../install/lanyd-remote-launch'
import {
  parseLanydStopOutcome,
  stopLanydCommand,
  type LanydStopOutcome
} from '../install/lanyd-remote-process-control'
import {
  execLanydRemote,
  type LanydRemoteExecTarget
} from '../install/lanyd-remote-runtime-control'
import { lanydActivationTransactionRoot } from './lanyd-activation-transaction'
import { heldDataRootOwnerFromLanydLog } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-startup-failure'
import {
  initialLanydActivationAdmissionCommand,
  parseInitialLanydActivationAdmission,
  type LanydInitialActivationAdmission
} from './lanyd-initial-activation-admission'

export const LANYD_SLOT_STOP_WAIT_SECONDS = 20

export type LanydSlotOptions = LanydRemoteExecTarget & {
  remoteHome: string
  /** Host Node for legacy slots only; a slot's own runtime marker wins. */
  nodePath: string
  userDataDir: string
  bindHost: string
  port: number
  readinessTimeoutMs?: number
  sleep?: (ms: number) => Promise<void>
}

export type LanydSlotIdentity = { version: string; remoteDir: string; buildHash: string }

function expectation(identity: LanydSlotIdentity): LanydActivationExpectation {
  return { buildHash: identity.buildHash, fullVersion: identity.version }
}

export function lanydSlotDir(options: LanydSlotOptions, version: string): string {
  return computeRemoteInstallDir(LANYD_INSTALL_MODEL, options.remoteHome, version)
}

/** Hash installed bytes so readiness must prove the same build. */
export async function resolveLanydSlotIdentity(
  options: LanydSlotOptions,
  version: string
): Promise<LanydSlotIdentity> {
  const remoteDir = lanydSlotDir(options, version)
  return { version, remoteDir, buildHash: await readRemoteLanydBuildHash(options, remoteDir) }
}

export async function launchLanydSlot(
  options: LanydSlotOptions,
  identity: LanydSlotIdentity
): Promise<ServeReadiness> {
  try {
    return await launchLanydSlotAndAwaitReadiness(
      options,
      {
        remoteInstallDir: identity.remoteDir,
        nodePath: options.nodePath,
        fullVersion: identity.version,
        userDataDir: options.userDataDir,
        bindHost: options.bindHost,
        port: options.port,
        // Every SSH launch is client-managed, so every one may idle out and be woken on connect.
        activationRoot: lanydActivationTransactionRoot(options.host, options.remoteHome)
      },
      expectation(identity)
    )
  } catch (error) {
    throw await withHeldDataRootCode(options, identity, error)
  }
}

/** Proves the slot serves, starting it only on proven exit. */
export async function ensureLanydSlotServing(
  options: LanydSlotOptions,
  identity: LanydSlotIdentity
): Promise<ServeReadiness> {
  const liveness = parseLanydLiveness(
    await execLanydRemote(options, lanydLivenessProbeCommand(options.host, identity.remoteDir))
  )
  if (liveness === 'LIVE') {
    return probeActiveLanydReadiness(
      { ...options, remoteInstallDir: identity.remoteDir },
      expectation(identity)
    )
  }
  if (!lanydLivenessProvenExited(liveness)) {
    throw new LanydActiveReadinessError(
      'unverifiable',
      `lanyd ${identity.version} process state is unverifiable.`
    )
  }
  return await launchLanydSlot(options, identity)
}

/** lanyd refused the data root to a live owner that still holds it, so retrying cannot succeed. Usually one this app didn't start; an orphan of ours is stopped the same way. */
async function withHeldDataRootCode(
  options: LanydSlotOptions,
  identity: LanydSlotIdentity,
  error: unknown
): Promise<unknown> {
  if (!(error instanceof LanydLaunchReadinessError)) {
    return error
  }
  const owner = heldDataRootOwnerFromLanydLog(error.message)
  if (!owner) {
    return error
  }
  try {
    // lanyd.log is append-only, so the refusal may predate this launch; the owner it named must still be live
    // with the same start timestamp so a recycled decimal PID cannot be misattributed.
    const admission = await dataRootOwnerAdmission(options, identity.remoteDir)
    if (admission.decision !== 'defer' || admission.livePid !== owner.pid) {
      return error
    }
    if (owner.startedAt !== null && admission.liveStartedAt !== owner.startedAt) {
      return error
    }
    return new LanydLaunchReadinessError(error.verdict, error.message, admission.code)
  } catch {
    return error
  }
}

/** `justLaunched` only for a slot this run started; otherwise the readiness PID must agree. */
export async function stopLanydSlot(
  options: LanydSlotOptions,
  remoteDir: string,
  justLaunched: boolean,
  expectedPid?: number
): Promise<LanydStopOutcome> {
  return parseLanydStopOutcome(
    await execLanydRemote(
      options,
      stopLanydCommand(
        options.host,
        remoteDir,
        justLaunched
          ? {
              waitSeconds: LANYD_SLOT_STOP_WAIT_SECONDS,
              justLaunched: true,
              nodePath: options.nodePath,
              ...(expectedPid !== undefined ? { expectedPid } : {})
            }
          : { waitSeconds: LANYD_SLOT_STOP_WAIT_SECONDS, nodePath: options.nodePath }
      )
    )
  )
}

type LanydSlotQuiescence = 'exited' | 'other-slot-serving'

/** Prove candidate exit before replacing state and rule out another running slot, unless it already serves. Missing PID files prove nothing: SSH may drop after nohup but before $! is recorded, so inspect data-root ownership. */
export async function quiesceInterruptedLanydSlot(
  options: LanydSlotOptions,
  /** `null` when nothing was launched, so only `otherSlot` needs ruling out. */
  version: string | null,
  otherSlot: LanydSlotIdentity | null
): Promise<LanydSlotQuiescence> {
  const remoteDir = version === null ? null : lanydSlotDir(options, version)
  const stopped =
    remoteDir === null ? 'already-exited' : await stopLanydSlot(options, remoteDir, false)
  let exited = stopped === 'stopped' || stopped === 'already-exited'
  if ((stopped === 'unknown' || stopped === 'unconfirmed') && remoteDir !== null) {
    // No verified answer, e.g. the slot died before readiness; liveness decides.
    exited = lanydLivenessProvenExited(await slotLiveness(options, remoteDir))
  }
  if (otherSlot) {
    const other = await slotLiveness(options, otherSlot.remoteDir)
    if (other === 'LIVE' && (exited || stopped === 'no-pid')) {
      // The serving slot holds the instance lock, so a PID-less launch cannot own the state.
      await probeActiveLanydReadiness(
        { ...options, remoteInstallDir: otherSlot.remoteDir },
        expectation(otherSlot)
      )
      return 'other-slot-serving'
    }
    if (!lanydLivenessProvenExited(other)) {
      throw new LanydActiveReadinessError(
        'unverifiable',
        `lanyd ${version ?? 'candidate'} (${stopped}) and ${otherSlot.version} (${other}) cannot both be ` +
          'ruled out as owners of the shared state; it was not replaced.'
      )
    }
  }
  if (!exited && stopped === 'no-pid' && remoteDir !== null) {
    exited = (await dataRootOwnerAdmission(options, remoteDir)).decision === 'proceed'
  }
  if (!exited) {
    throw new LanydActiveReadinessError(
      'unverifiable',
      `lanyd ${version ?? 'candidate'} could not be confirmed stopped (${stopped}); replacing its state would be unsafe.`
    )
  }
  return 'exited'
}

export async function dataRootOwnerAdmission(
  options: LanydSlotOptions,
  remoteDir: string
): Promise<LanydInitialActivationAdmission> {
  return parseInitialLanydActivationAdmission(
    await execLanydRemote(
      options,
      initialLanydActivationAdmissionCommand(
        options.host,
        options.userDataDir,
        remoteDir,
        options.nodePath
      )
    )
  )
}

/** A dead `.lanyd-pid` can name an older launcher's shell; the data-root owner records must be clear too. */
export async function slotProvenStopped(
  options: LanydSlotOptions,
  remoteDir: string,
  /** Slots whose runtime may read the owner records when this slot's own runtime is what broke. */
  fallbackRuntimeDirs: readonly string[] = []
): Promise<boolean> {
  if (!lanydLivenessProvenExited(await slotLiveness(options, remoteDir))) {
    return false
  }
  for (const dir of [remoteDir, ...fallbackRuntimeDirs]) {
    const output = await execLanydRemote(
      options,
      initialLanydActivationAdmissionCommand(
        options.host,
        options.userDataDir,
        dir,
        options.nodePath
      )
    ).catch((error: unknown) => {
      // A runtime that exits non-zero answered nothing; a dropped SSH command proves nothing either way.
      if (isUnconfirmedSshCommandTermination(error)) {
        throw error
      }
      return ''
    })
    // Any runtime reads the same owner records; only a silent one (it could not start) tries the next.
    if (/^(CLEAR|LIVE |UNVERIFIABLE )/mu.test(output)) {
      return parseInitialLanydActivationAdmission(output).decision === 'proceed'
    }
  }
  return false
}

export async function slotLiveness(
  options: LanydSlotOptions,
  remoteDir: string
): Promise<LanydLiveness> {
  return parseLanydLiveness(
    await execLanydRemote(options, lanydLivenessProbeCommand(options.host, remoteDir))
  )
}
