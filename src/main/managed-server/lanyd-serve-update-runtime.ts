// Plain-Node runtime entrypoint loaded by `lany serve --supervise` update helpers after electron-vite replaces out/main.
export { evaluateLanydActivation } from './activation/lanyd-activation-gate'
export {
  resolveLanydActivationReadinessTimeout,
  withLanydActivationLock
} from './activation/lanyd-activation-lock'
export { withActivatedVersion } from './activation/lanyd-activation-record'
export { captureLanydActivationSnapshot } from './activation/lanyd-activation-snapshot-capture'
export {
  readLanydCandidateProcess,
  lanydCandidateWasLastOwner,
  stopRecordedLanydCandidate
} from './activation/lanyd-foreground-candidate-process'
export { putTransactionIncumbentBack } from './activation/lanyd-transaction-incumbent'
export {
  readLanydActivationRecord,
  readLanydActivationRecordStrict,
  writeLanydActivationRecord
} from './activation/lanyd-activation-record-store'
export { recoverInterruptedLanydActivation } from './activation/lanyd-activation-recovery'
export { writeLanydActivationTransaction } from './activation/lanyd-activation-transaction-store'
export {
  createLanydActivationTransaction,
  withLanydActivationCandidateProcess,
  withLanydActivationCandidateReady,
  withLanydActivationIncumbentStopped,
  withLanydActivationSnapshot
} from './activation/lanyd-activation-transaction-transitions'
export {
  initLanydHeldFenceTokenFile,
  LANYD_HELD_FENCE_TOKENS_FILE_NAME
} from './activation/lanyd-held-fence-tokens'
export { lanydSnapshotPath, recoverLanydIncumbent } from './activation/lanyd-incumbent-recovery'
export { LANYD_SHUTDOWN_DEADLINE_MS } from '../lanyd/host-lifecycle/managed-stop/lanyd-stop-deadlines'
export { resolveLanydSlotIdentity } from './activation/lanyd-recovery-slot'
export { rollBackUnchangedLanydActivation } from './activation/lanyd-unchanged-state-rollback'
export { lanydSnapshotsRoot } from './host-state/lanyd-snapshot-room'
export { execLanydStateMutationOr } from './host-state/lanyd-state-mutation-exec'
export {
  captureLanydStateSnapshotCommand,
  lanydSnapshotDirName,
  parseLanydSnapshotCapture
} from './host-state/lanyd-state-snapshot'
export { lanydSnapshotFailureReason } from './host-state/lanyd-state-snapshot-space'
export { createLocalLanydHostTransport } from './install/lanyd-local-host-transport'
export { readRemoteLanydBuildHash } from './install/lanyd-remote-build-hash'
export { gcOldLanydVersions } from './install/lanyd-remote-gc'
export { lanydRemoteBaseDir } from './install/lanyd-remote-windows-node'
export { acquireProfileStateMaintenance } from '../persistence/profile-state/access/profile-state-access'
export { LANYD_INSTALL_MODEL, remoteInstallVersionDirRegex } from './install/remote-install-model'
export { gcRemoteNodeRuntimeStore } from './install/remote-node-runtime-store-gc'
export {
  computeRemoteInstallDir,
  isRemoteInstallComplete
} from './install/remote-versioned-install'
export { getRemoteHostPlatform } from '../ssh/remote-host/ssh-remote-platform'
