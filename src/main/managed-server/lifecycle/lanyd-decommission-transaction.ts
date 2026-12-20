// Only process-exited may commit; dispatched phases nest under prepared for released readers.
import {
  serializeLanydActivationRecord,
  withDeactivatedVersion,
  withDeactivatedVersionCommitted,
  type LanydActivationRecord
} from '../activation/lanyd-activation-record'
import { LANYD_ACTIVATION_TRANSACTION_SCHEMA_VERSION } from '../activation/lanyd-activation-transaction-schema'
import type { LanydManagedStopRequest } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'

export type LanydDecommissionTransaction = {
  schemaVersion: typeof LANYD_ACTIVATION_TRANSACTION_SCHEMA_VERSION
  transactionId: string
  operation: 'decommission'
  phase: 'prepared' | 'stop-dispatched' | 'process-exited'
  startedAt: string
  updatedAt: string
  activeVersion: string
  recordBefore: LanydActivationRecord
  recordAfter: LanydActivationRecord
  request: LanydManagedStopRequest | null
}

/** Released desktops drop this field. */
type LanydDecommissionDispatch = {
  phase: 'stop-dispatched' | 'process-exited'
  request: LanydManagedStopRequest
}

type LanydDecommissionJournal = Omit<LanydDecommissionTransaction, 'phase' | 'request'> & {
  phase: 'prepared'
  request: null
  dispatched?: LanydDecommissionDispatch
}

export type LanydDecommissionRecoveryPlan =
  | { action: 'confirm-decommissioned'; version: string; record: LanydActivationRecord | null }
  /** Completion or cancellation must settle a possibly delivered request. */
  | { action: 'resume-stop'; request: LanydManagedStopRequest; record: LanydActivationRecord }
  | { action: 'keep-serving'; version: string }

export function createLanydDecommissionTransaction(options: {
  transactionId: string
  recordBefore: LanydActivationRecord & { active: string }
  now: Date
}): LanydDecommissionTransaction {
  const timestamp = options.now.toISOString()
  return {
    schemaVersion: LANYD_ACTIVATION_TRANSACTION_SCHEMA_VERSION,
    transactionId: options.transactionId,
    operation: 'decommission',
    phase: 'prepared',
    startedAt: timestamp,
    updatedAt: timestamp,
    activeVersion: options.recordBefore.active,
    recordBefore: options.recordBefore,
    recordAfter: withDeactivatedVersion(options.recordBefore),
    request: null
  }
}

export function withLanydDecommissionStopDispatched(
  transaction: LanydDecommissionTransaction,
  request: LanydManagedStopRequest,
  now: Date
): LanydDecommissionTransaction {
  return { ...transaction, phase: 'stop-dispatched', updatedAt: now.toISOString(), request }
}

export function withLanydDecommissionProcessExited(
  transaction: LanydDecommissionTransaction,
  now: Date
): LanydDecommissionTransaction {
  return { ...transaction, phase: 'process-exited', updatedAt: now.toISOString() }
}

/** Keep top-level prepared so released readers relaunch the recorded build instead of downgrading.
 * Their parser drops dispatched; their completed-stop path loses activeAppVersion protection. */
export function lanydDecommissionJournal(
  transaction: LanydDecommissionTransaction
): LanydDecommissionJournal {
  const { phase, request, ...rest } = transaction
  return phase === 'prepared' || !request
    ? { ...rest, phase: 'prepared', request: null }
    : { ...rest, phase: 'prepared', request: null, dispatched: { phase, request } }
}

export function lanydDecommissionTransactionDefect(
  transaction: LanydDecommissionTransaction
): string | null {
  if (transaction.recordBefore.active !== transaction.activeVersion) {
    return 'decommission version does not match recordBefore'
  }
  if (
    serializeLanydActivationRecord(transaction.recordAfter) !==
    serializeLanydActivationRecord(withDeactivatedVersion(transaction.recordBefore))
  ) {
    return 'recordAfter is not the deactivated recordBefore'
  }
  if (transaction.request && transaction.request.version !== transaction.activeVersion) {
    return 'stop request names another version'
  }
  return null
}

export function planLanydDecommissionRecovery(
  transaction: LanydDecommissionTransaction,
  committed: boolean
): LanydDecommissionRecoveryPlan {
  if (committed) {
    return { action: 'confirm-decommissioned', version: transaction.activeVersion, record: null }
  }
  if (transaction.phase === 'process-exited') {
    return {
      action: 'confirm-decommissioned',
      version: transaction.activeVersion,
      record: committedLanydDecommissionRecord(transaction)
    }
  }
  if (transaction.phase === 'stop-dispatched' && transaction.request) {
    return {
      action: 'resume-stop',
      request: transaction.request,
      record: committedLanydDecommissionRecord(transaction)
    }
  }
  return { action: 'keep-serving', version: transaction.activeVersion }
}

/** Preserve advisory fields alongside the journaled recordAfter. */
export function committedLanydDecommissionRecord(
  transaction: LanydDecommissionTransaction
): LanydActivationRecord {
  return withDeactivatedVersionCommitted(transaction.recordBefore)
}
