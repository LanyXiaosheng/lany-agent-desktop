// Plain-Node runtime entrypoint loaded by `lany serve --supervise` update helpers after electron-vite replaces out/main.
export { evaluateOrcadActivation } from './activation/lanyd-activation-gate'
export {
  resolveOrcadActivationReadinessTimeout,
  withOrcadActivationLock
} from './activation/lanyd-activation-lock'
export { withActivatedVersion } from './activation/lanyd-activation-record'
export { captureOrcadActivationSnapshot } from './activation/lanyd-activation-snapshot-capture'
export {
  readOrcadCandidateProcess,
  orcadCandidateWasLastOwner,
  stopRecordedOrcadCandidate
} from './activation/lanyd-foreground-candidate-process'
export { putTransactionIncumbentBack } from './activation/lanyd-transaction-incumbent'
export {
  readOrcadActivationRecord,
  readOrcadActivationRecordStrict,
  writeOrcadActivationRecord
} from './activation/lanyd-activation-record-store'
export { recoverInterruptedOrcadActivation } from './activation/lanyd-activation-recovery'
export { writeOrcadActivationTransaction } from './activation/lanyd-activation-transaction-store'
export {
  createOrcadActivationTransaction,
  withOrcadActivationCandidateProcess,
  withOrcadActivationCandidateReady,
  withOrcadActivationIncumbentStopped,
  withOrcadActivationSnapshot
} from './activation/lanyd-activation-transaction-transitions'
export {
  initOrcadHeldFenceTokenFile,
  ORCAD_HELD_FENCE_TOKENS_FILE_NAME
} from './activation/lanyd-held-fence-tokens'
export { orcadSnapshotPath, recoverOrcadIncumbent } from './activation/lanyd-incumbent-recovery'
export { ORCAD_SHUTDOWN_DEADLINE_MS } from '../lanyd/host-lifecycle/managed-stop/lanyd-stop-deadlines'
export { resolveOrcadSlotIdentity } from './activation/lanyd-recovery-slot'
export { rollBackUnchangedOrcadActivation } from './activation/lanyd-unchanged-state-rollback'
export { orcadSnapshotsRoot } from './host-state/lanyd-snapshot-room'
export { execOrcadStateMutationOr } from './host-state/lanyd-state-mutation-exec'
export {
  captureOrcadStateSnapshotCommand,
  orcadSnapshotDirName,
  parseOrcadSnapshotCapture
} from './host-state/lanyd-state-snapshot'
export { orcadSnapshotFailureReason } from './host-state/lanyd-state-snapshot-space'
export { createLocalOrcadHostTransport } from './install/lanyd-local-host-transport'
export { readRemoteOrcadBuildHash } from './install/lanyd-remote-build-hash'
export { gcOldOrcadVersions } from './install/lanyd-remote-gc'
export { orcadRemoteBaseDir } from './install/lanyd-remote-windows-node'
export { acquireProfileStateMaintenance } from '../persistence/profile-state/access/profile-state-access'
export { ORCAD_INSTALL_MODEL, remoteInstallVersionDirRegex } from './install/remote-install-model'
export { gcRemoteNodeRuntimeStore } from './install/remote-node-runtime-store-gc'
export {
  computeRemoteInstallDir,
  isRemoteInstallComplete
} from './install/remote-versioned-install'
export { getRemoteHostPlatform } from '../ssh/remote-host/ssh-remote-platform'
