/** Activate under a durable host fence/journal only after candidate readiness. Recover the incumbent only with safe profile state; retain changed state/snapshot for explicit recovery. */
import { logLanydActivationOutcome } from '../activation/lanyd-activation-outcome-log'
import { join } from 'node:path'
import type { LanydHostTransport } from './lanyd-host-transport'
import type { LanydUpdateForce } from '../activation/lanyd-update-plan'
import { LANYD_INSTALL_MODEL } from './remote-install-model'
import { computeRemoteInstallDir, readLocalFullVersion } from './remote-versioned-install'
import { readLanydActivationRecord } from '../activation/lanyd-activation-record-store'
import type { LanydActivationRecord } from '../activation/lanyd-activation-record'
import type { LanydActivationVerdict } from '../activation/lanyd-activation-gate'
import type { LanydTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import { installLanydBundle } from './lanyd-remote-install'
import type { InstallLockWait } from './remote-install-lock'
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import type { NodeRuntimeTarget } from '../../../shared/node-runtime/node-runtime-pin'
import { LANYD_STARTUP_READINESS_TIMEOUT_MS } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-profile-preflight'
import { materializeLanydArtifact } from '../../lanyd/artifact-slots/lanyd-artifact-materializer'
import { readLanydBundleTarget } from './lanyd-deployment-target'
import { resolveLanydRuntimeTarget } from '../lifecycle/lanyd-runtime-target'
import {
  lanydNodeRuntimeInstallOptions,
  type NodeRuntimeDownloadBudget
} from './lanyd-node-runtime-install-options'
import {
  lanydActivationFenceExists,
  resolveLanydActivationReadinessTimeout,
  withLanydActivationLock
} from '../activation/lanyd-activation-lock'
import { activateInstalledLanyd } from '../activation/lanyd-installed-activation'
import { lanydActivationFenceRefusal } from '../activation/lanyd-activation-fence-hold'

export type LanydDeployOptions = {
  conn: LanydHostTransport
  host: RemoteHostPlatform
  remoteHome: string
  /** An already assembled bundle; otherwise materialize the packaged template for this host. */
  localLanydDir?: string
  /** The bundle's runtime target; read from `localLanydDir` or probed when absent. */
  target?: NodeRuntimeTarget
  /** Where the pinned runtime archive is cached; defaults beside the lanyd artifact cache. */
  runtimeCacheRoot?: string
  nodePath: string
  userDataDir: string
  bindHost: string
  port: number
  /** Caller supplies a protocol-aware census; unanswered host evidence must never become zero live terminals. */
  census: LanydTerminalCensus
  /** Bind census to its incumbent record; a changed locked record makes earlier counts unverifiable. */
  censusRecord?: LanydActivationRecord
  /** WSL only: the record and fence this connect read moments ago; skips the same pre-upload reads. */
  preRead?: { record: LanydActivationRecord; fenceOpen: boolean }
  /** WSL only: a same-version deploy skips its fence; the caller's wake re-checks under its own. */
  sameVersionFencedByCaller?: boolean
  /** Recount under fence just before stopping the same incumbent; uploads may outdate initial counts and failures stay unverifiable. */
  recountCensus: () => Promise<LanydTerminalCensus>
  /** Best-effort reopen when incumbent keeps serving; admission also expires server-side. */
  releaseIncumbentAdmission: () => Promise<void>
  force?: LanydUpdateForce
  /** The Lany Agent app version activating, recorded so an older client never downgrades the host. */
  appVersion?: string
  /** Reapply version policy under lock because peer activation/stop may land during upload. */
  admitRecord?: (record: LanydActivationRecord, candidateVersion: string) => string | null
  readinessTimeoutMs?: number
  /** WSL only; SSH hosts always re-hash the runtime (see `installLanydBundle`). */
  recordedNodeRuntimeProbe?: boolean
  /** WSL only: bounded Node runtime downloads; SSH keeps the default timing. */
  nodeRuntimeDownload?: NodeRuntimeDownloadBudget
  /** WSL only: the host is a distro on this machine (see `installLanydBundle`). */
  localWslHost?: boolean
  /** Another install holds this version's lock; lets the UI say what the connect waits for. */
  onInstallLockWait?: (wait: InstallLockWait | null) => void
  now?: () => Date
  sleep?: (ms: number) => Promise<void>
  signal?: AbortSignal
}

export type LanydDeployResult =
  | { outcome: 'installed-and-activated'; fullVersion: string; verdict: LanydActivationVerdict }
  | { outcome: 'already-active'; fullVersion: string }
  | {
      outcome: 'installed-not-activated'
      fullVersion: string
      code: string
      reason: string
      /** The candidate's own preflight or launch check failed; a deferral never sets this. */
      startCheckFailed?: true
      /** This deploy uploaded the slot rather than finding it already installed. */
      freshlyInstalled?: true
      /** Full force may pass this uncounted-census deferral once the candidate proves no daemon. */
      forceable?: true
      liveTerminals?: number
    }

export async function deployLanyd(
  input: LanydDeployOptions,
  retryClearedFence = true
): Promise<LanydDeployResult> {
  const target =
    input.target ??
    (input.localLanydDir
      ? readLanydBundleTarget(input.localLanydDir)
      : await resolveLanydRuntimeTarget(input))
  const runtimeCacheRoot =
    input.runtimeCacheRoot ?? join(getAppEnvironment().getPath('userData'), 'lanyd-artifacts')
  const options = {
    ...input,
    target,
    readinessTimeoutMs: resolveLanydActivationReadinessTimeout(
      input.readinessTimeoutMs,
      LANYD_STARTUP_READINESS_TIMEOUT_MS
    ),
    ...lanydNodeRuntimeInstallOptions(target, runtimeCacheRoot, input),
    localLanydDir:
      input.localLanydDir ?? (await materializeLanydArtifact(target, { signal: input.signal }))
  }
  const fullVersion = readLocalFullVersion(options.localLanydDir)
  const remoteDir = computeRemoteInstallDir(LANYD_INSTALL_MODEL, options.remoteHome, fullVersion)
  const held = async (): Promise<LanydDeployResult> => {
    const { cleared, ...refusal } = await lanydActivationFenceRefusal(options, 'update')
    // Retry one cleared abandoned fence; repeated abandonment must surface to the caller.
    if (cleared && retryClearedFence) {
      return deployLanyd(
        {
          ...input,
          preRead: undefined,
          sameVersionFencedByCaller: undefined,
          target,
          localLanydDir: options.localLanydDir
        },
        false
      )
    }
    return { outcome: 'installed-not-activated', fullVersion, ...refusal }
  }
  // Refuse before upload, then re-read both admission inputs under fence.
  const preUploadRecord = options.preRead?.record ?? (await readLanydActivationRecord(options))
  const censusRecord = options.censusRecord ?? preUploadRecord
  // An unanswered probe only skips this shortcut; lock acquisition still arbitrates.
  if (
    !options.preRead?.fenceOpen &&
    (await lanydActivationFenceExists(options).catch(() => false))
  ) {
    return held()
  }

  const installed = await installLanydBundle(options, fullVersion, remoteDir)
  if (options.sameVersionFencedByCaller && preUploadRecord.active === fullVersion) {
    return { outcome: 'already-active', fullVersion }
  }

  const result = await logLanydActivationOutcome(
    `update to ${fullVersion}`,
    () =>
      withLanydActivationLock(
        options,
        (lock) =>
          activateInstalledLanyd({ ...options, censusRecord }, fullVersion, remoteDir, lock),
        held
      ),
    ['installed-and-activated', 'already-active']
  )
  return installed === 'uploaded' && result.outcome === 'installed-not-activated'
    ? { ...result, freshlyInstalled: true }
    : result
}
