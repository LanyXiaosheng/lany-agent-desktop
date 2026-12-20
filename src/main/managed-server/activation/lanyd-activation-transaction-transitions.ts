import type { LanydActivationRecord } from './lanyd-activation-record'
import { LANYD_ACTIVATION_TRANSACTION_SCHEMA_VERSION } from './lanyd-activation-transaction-schema'
import type { LanydCandidateProcess } from './lanyd-foreground-candidate-process'
import type {
  LanydActivateTransaction,
  LanydRollbackTransaction
} from './lanyd-activation-transaction'

export function createLanydActivationTransaction(options: {
  transactionId: string
  candidateVersion: string
  appVersion?: string
  recordBefore: LanydActivationRecord
  snapshotDirName: string
  now: Date
}): LanydActivateTransaction {
  const timestamp = options.now.toISOString()
  return {
    schemaVersion: LANYD_ACTIVATION_TRANSACTION_SCHEMA_VERSION,
    transactionId: options.transactionId,
    operation: 'activate',
    phase: 'prepared',
    startedAt: timestamp,
    updatedAt: timestamp,
    candidateVersion: options.candidateVersion,
    candidateAppVersion: options.appVersion ?? null,
    recordBefore: options.recordBefore,
    recordAfter: null,
    snapshot: { dirName: options.snapshotDirName, state: 'pending' }
  }
}

export function withLanydActivationIncumbentStopped(
  transaction: LanydActivateTransaction,
  now: Date
): LanydActivateTransaction {
  return {
    ...transaction,
    phase: 'incumbent-stopped',
    updatedAt: now.toISOString()
  }
}

export function withLanydActivationSnapshot(
  transaction: LanydActivateTransaction,
  state: 'captured' | 'empty',
  now: Date
): LanydActivateTransaction {
  return {
    ...transaction,
    phase: 'snapshot-captured',
    updatedAt: now.toISOString(),
    snapshot: { dirName: transaction.snapshot.dirName, state }
  }
}

export function withLanydActivationCandidateProcess(
  transaction: LanydActivateTransaction,
  candidateProcess: LanydCandidateProcess,
  now: Date
): LanydActivateTransaction {
  return { ...transaction, updatedAt: now.toISOString(), candidateProcess }
}

export function withLanydActivationCandidateReady(
  transaction: LanydActivateTransaction,
  recordAfter: LanydActivationRecord,
  now: Date
): LanydActivateTransaction {
  return {
    ...transaction,
    phase: 'candidate-ready',
    updatedAt: now.toISOString(),
    recordAfter
  }
}

export function createLanydRollbackTransaction(options: {
  transactionId: string
  incumbentVersion: string
  targetVersion: string
  recordBefore: LanydActivationRecord
  recordAfter: LanydActivationRecord
  rescueDirName: string
  now: Date
}): LanydRollbackTransaction {
  const timestamp = options.now.toISOString()
  return {
    schemaVersion: LANYD_ACTIVATION_TRANSACTION_SCHEMA_VERSION,
    transactionId: options.transactionId,
    operation: 'rollback',
    phase: 'prepared',
    startedAt: timestamp,
    updatedAt: timestamp,
    incumbentVersion: options.incumbentVersion,
    targetVersion: options.targetVersion,
    recordBefore: options.recordBefore,
    recordAfter: options.recordAfter,
    rescue: { dirName: options.rescueDirName, state: 'pending' }
  }
}

export function withLanydRollbackPhase(
  { stopRequest: _stopRequest, ...transaction }: LanydRollbackTransaction,
  phase: 'incumbent-stopped' | 'rollback-state-restored' | 'target-ready',
  now: Date
): LanydRollbackTransaction {
  return { ...transaction, phase, updatedAt: now.toISOString() }
}

export function withLanydRollbackRescue(
  transaction: LanydRollbackTransaction,
  state: 'captured' | 'empty',
  now: Date
): LanydRollbackTransaction {
  return {
    ...transaction,
    phase: 'rescue-captured',
    updatedAt: now.toISOString(),
    rescue: { dirName: transaction.rescue.dirName, state }
  }
}
