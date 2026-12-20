/** Unchanged state makes restoring the snapshot a no-op, so rollback is one atomic record write. Any doubt keeps record and snapshot. */
import { execLanydRemote } from '../install/lanyd-remote-runtime-control'
import { lanydRemoteBaseDir } from '../install/lanyd-remote-windows-node'
import {
  compareLanydStateSnapshotCommand,
  lanydSnapshotIsUnchanged
} from '../host-state/lanyd-state-snapshot'
import { LANYD_RECOVERY_CHANGED_STATE_CODE } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { errorMessage } from '../../../shared/errors/error-message'
import { withLanydActivationLock } from './lanyd-activation-lock'
import { withRolledBackVersion, type LanydActivationRecord } from './lanyd-activation-record'
import {
  readLanydActivationRecordStrict,
  writeLanydActivationRecord
} from './lanyd-activation-record-store'
import { readLanydActivationTransaction } from './lanyd-activation-transaction-store'
import {
  initialLanydActivationAdmissionCommand,
  parseInitialLanydActivationAdmission
} from './lanyd-initial-activation-admission'
import { lanydSnapshotPath } from './lanyd-incumbent-recovery'
import type { LanydSlotOptions } from './lanyd-recovery-slot'

export type LanydUnchangedStateRollback =
  | { outcome: 'rolled-back'; record: LanydActivationRecord }
  /** `retry` marks a refusal another run or a later boot may clear by itself. */
  | { outcome: 'refused'; code: string; retry: boolean; reason: string }

export async function rollBackUnchangedLanydActivation(
  options: LanydSlotOptions,
  input: {
    /** The unusable active slot; a record that moved on is not this caller's to roll back. */
    activeVersion: string
    /** Proves the exact predecessor and names a slot dir whose runtime can run the owner probe. */
    provePredecessor: (
      record: LanydActivationRecord
    ) => Promise<{ runtimeDir: string } | { refusal: string }>
    now?: () => Date
  }
): Promise<LanydUnchangedStateRollback> {
  const refuse = (code: string, reason: string, retry = false): LanydUnchangedStateRollback => ({
    outcome: 'refused',
    code,
    retry,
    reason
  })
  try {
    return await withLanydActivationLock<LanydUnchangedStateRollback>(
      options,
      async () => {
        if (await readLanydActivationTransaction(options)) {
          return refuse(
            'lanyd_boot_rollback_transaction_pending',
            'An interrupted activation must be reconciled first.',
            true
          )
        }
        const record = await readLanydActivationRecordStrict(options)
        if (record.active !== input.activeVersion) {
          return refuse(
            'lanyd_boot_rollback_record_changed',
            'Another run changed the activation record.',
            true
          )
        }
        if (!record.snapshot) {
          return refuse(
            'lanyd_boot_rollback_snapshot_missing',
            'The activation record names no pre-activation snapshot.'
          )
        }
        const predecessor = await input.provePredecessor(record)
        if ('refusal' in predecessor) {
          return refuse('lanyd_boot_rollback_no_safe_predecessor', predecessor.refusal)
        }
        const owner = parseInitialLanydActivationAdmission(
          await execLanydRemote(
            options,
            initialLanydActivationAdmissionCommand(
              options.host,
              options.userDataDir,
              predecessor.runtimeDir,
              options.nodePath
            )
          )
        )
        if (owner.decision !== 'proceed') {
          return refuse(owner.code, owner.reason, true)
        }
        const snapshotDir = lanydSnapshotPath(options, record.snapshot.dirName)
        const comparison = await execLanydRemote(
          options,
          compareLanydStateSnapshotCommand(
            options.host,
            options.userDataDir,
            snapshotDir,
            lanydRemoteBaseDir(options.host, options.remoteHome)
          )
        ).catch(() => '')
        if (!lanydSnapshotIsUnchanged(comparison)) {
          return refuse(
            LANYD_RECOVERY_CHANGED_STATE_CODE,
            `Profile state changed since the snapshot at ${snapshotDir} (or the comparison ` +
              'could not be made), so the previous build was not started against it. The ' +
              'snapshot is retained.'
          )
        }
        const rolledBack = withRolledBackVersion(record, (input.now ?? (() => new Date()))())
        await writeLanydActivationRecord(options, rolledBack)
        return { outcome: 'rolled-back', record: rolledBack }
      },
      () =>
        refuse('lanyd_boot_rollback_fence_held', 'Another run holds the activation fence.', true)
    )
  } catch (error) {
    return refuse(
      'lanyd_boot_rollback_unverifiable',
      `The rollback preconditions could not be verified: ${errorMessage(error)}`
    )
  }
}
