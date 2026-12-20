/** Managed lanyd servers over SSH; desktop-only, so web clients leave it undefined. */
import { ipcRenderer } from 'electron'
import type {
  LanydDeltaMovePreview,
  LanydDeltaMoveResult,
  LanydManagedCancelStopResult,
  LanydManagedConversionResult,
  LanydManagedDeployResult,
  LanydManagedForgetResult,
  LanydManagedPastLiveTerminals,
  LanydManagedPendingMigrationRow,
  LanydManagedRecoveryResult,
  LanydManagedRestartResult,
  LanydManagedStaleLockReclaimRequest,
  LanydManagedStaleLockReclaimResult,
  LanydManagedRollbackResult,
  LanydManagedRuntimeStatus,
  LanydManagedStopResult
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import type { PublicKnownRuntimeEnvironment } from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import type {
  RuntimeSshAccessLinkRequest,
  RuntimeSshAccessUnlinkRequest
} from '../../../shared/remote-runtime/host-catalog/runtime-ssh-access'

export type ManagedLanydPreloadApi = {
  deploy: (args: {
    name: string
    sshTargetId: string
    force?: boolean
  }) => Promise<LanydManagedDeployResult>
  /** `terminalCensus: false` skips asking the host for its terminal count. */
  getStatus: (args: {
    selector: string
    terminalCensus?: false
  }) => Promise<LanydManagedRuntimeStatus>
  update: (args: {
    selector: string
    force?: boolean
    pastLiveTerminals?: LanydManagedPastLiveTerminals
  }) => Promise<LanydManagedDeployResult>
  rollback: (args: { selector: string }) => Promise<LanydManagedRollbackResult>
  recover: (args: {
    selector: string
    /** Restore the snapshot over state a rejected build changed; see LANYD_RECOVERY_CHANGED_STATE_CODE. */
    acceptChangedState?: boolean
  }) => Promise<LanydManagedRecoveryResult>
  /** Restarts from this client's SSH session; refused while terminals run. */
  restart: (args: { selector: string }) => Promise<LanydManagedRestartResult>
  /** Without `yes`, only reports whether the host's instance lock may be cleared. */
  reclaimStaleLock: (
    args: { selector: string } & LanydManagedStaleLockReclaimRequest
  ) => Promise<LanydManagedStaleLockReclaimResult>
  stop: (args: { selector: string }) => Promise<LanydManagedStopResult>
  cancelStop: (args: { selector: string }) => Promise<LanydManagedCancelStopResult>
  forget: (args: { selector: string }) => Promise<LanydManagedForgetResult>
  linkSshAccess: (args: RuntimeSshAccessLinkRequest) => Promise<PublicKnownRuntimeEnvironment>
  unlinkSshAccess: (args: RuntimeSshAccessUnlinkRequest) => Promise<PublicKnownRuntimeEnvironment>
  convertSshHost: (args: {
    sshTargetId: string
    name: string
  }) => Promise<LanydManagedConversionResult>
  listPendingMigrations: () => Promise<LanydManagedPendingMigrationRow[]>
  previewDeltaMove: (args: { sshTargetId: string }) => Promise<LanydDeltaMovePreview>
  moveDelta: (args: { sshTargetId: string }) => Promise<LanydDeltaMoveResult>
  keepServerVersion: (args: { sshTargetId: string }) => Promise<void>
  /** "Move anyway": the next connect leaves what can't move on this desktop. */
  allowMoveLeavingBehind: (args: { sshTargetId: string }) => Promise<void>
}

export const managedLanydApi: ManagedLanydPreloadApi = {
  deploy: (args) => ipcRenderer.invoke('runtimeEnvironments:deployLanyd', args),
  getStatus: (args) => ipcRenderer.invoke('runtimeEnvironments:getLanydStatus', args),
  update: (args) => ipcRenderer.invoke('runtimeEnvironments:updateLanyd', args),
  rollback: (args) => ipcRenderer.invoke('runtimeEnvironments:rollbackLanyd', args),
  recover: (args) => ipcRenderer.invoke('runtimeEnvironments:recoverLanyd', args),
  restart: (args) => ipcRenderer.invoke('runtimeEnvironments:restartLanyd', args),
  reclaimStaleLock: (args) => ipcRenderer.invoke('runtimeEnvironments:reclaimLanydStaleLock', args),
  stop: (args) => ipcRenderer.invoke('runtimeEnvironments:stopLanyd', args),
  cancelStop: (args) => ipcRenderer.invoke('runtimeEnvironments:cancelLanydStop', args),
  forget: (args) => ipcRenderer.invoke('runtimeEnvironments:forgetLanyd', args),
  linkSshAccess: (args) => ipcRenderer.invoke('runtimeEnvironments:linkSshAccess', args),
  unlinkSshAccess: (args) => ipcRenderer.invoke('runtimeEnvironments:unlinkSshAccess', args),
  convertSshHost: (args) =>
    ipcRenderer.invoke('runtimeEnvironments:convertSshHostToManagedLanyd', args),
  listPendingMigrations: () => ipcRenderer.invoke('runtimeEnvironments:listPendingLanydMigrations'),
  previewDeltaMove: (args) => ipcRenderer.invoke('runtimeEnvironments:previewLanydDeltaMove', args),
  moveDelta: (args) => ipcRenderer.invoke('runtimeEnvironments:moveLanydDelta', args),
  keepServerVersion: (args) =>
    ipcRenderer.invoke('runtimeEnvironments:keepLanydServerVersion', args),
  allowMoveLeavingBehind: (args) =>
    ipcRenderer.invoke('runtimeEnvironments:allowLanydMoveLeavingBehind', args)
}
