/** Capture runs only after the incumbent's confirmed exit: a live SQLite WAL is not a backup boundary. */
import { execLanydStateMutationOr } from '../host-state/lanyd-state-mutation-exec'
import { lanydSnapshotsRoot } from '../host-state/lanyd-snapshot-room'
import {
  captureLanydStateSnapshotCommand,
  parseLanydSnapshotCapture
} from '../host-state/lanyd-state-snapshot'
import { lanydSnapshotFailureReason } from '../host-state/lanyd-state-snapshot-space'
import { lanydRemoteBaseDir } from '../install/lanyd-remote-windows-node'
import type { LanydActivationRecord, LanydStateSnapshot } from './lanyd-activation-record'
import type { LanydActivateTransaction } from './lanyd-activation-transaction'
import { lanydSnapshotPath } from './lanyd-incumbent-recovery'
import type { LanydSlotOptions } from './lanyd-recovery-slot'

export type LanydActivationSnapshotCapture =
  | { state: 'captured' | 'empty'; snapshot: LanydStateSnapshot | null }
  | { state: 'failed'; reason: string | null }

export async function captureLanydActivationSnapshot(
  options: LanydSlotOptions,
  transaction: Pick<LanydActivateTransaction, 'snapshot' | 'candidateVersion' | 'startedAt'>,
  recordBefore: LanydActivationRecord
): Promise<LanydActivationSnapshotCapture> {
  const { dirName } = transaction.snapshot
  const output = await execLanydStateMutationOr(
    options,
    captureLanydStateSnapshotCommand(
      options.host,
      options.userDataDir,
      lanydSnapshotPath(options, dirName),
      lanydRemoteBaseDir(options.host, options.remoteHome),
      {
        snapshotsRoot: lanydSnapshotsRoot(options),
        keep: [dirName, ...(recordBefore.snapshot ? [recordBefore.snapshot.dirName] : [])]
      }
    ),
    'FAILED'
  )
  const state = parseLanydSnapshotCapture(output)
  if (state === 'failed') {
    return { state, reason: lanydSnapshotFailureReason(output) }
  }
  return {
    state,
    snapshot:
      state === 'captured'
        ? {
            dirName,
            takenBeforeVersion: transaction.candidateVersion,
            readableByVersion: recordBefore.active,
            takenAt: transaction.startedAt
          }
        : null
  }
}
