import { lstatSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { z } from 'zod'
import { readNodeFileSyncWithinLimit } from '../../../../shared/file-content/node-bounded-file-reader'
import { writeDurableSecureJsonFile } from '../../../../shared/secure-storage/secure-file'
import { hasErrorCode } from '../../../daemon/endpoint/identity/daemon-process-inspection'
import {
  LANYD_STOP_RECEIPTS_DIRNAME,
  LanydCompletedStopReceiptSchema,
  LanydManagedStopRequestSchema,
  LanydDaemonRetirementRecordSchema,
  lanydManagedStopRequestKey,
  type LanydCompletedStopReceipt,
  type LanydDaemonRetirementRecord,
  type LanydManagedStopRequest
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'

const RECEIPT_MAX_BYTES = 64 * 1024

type ReceiptKind = 'completed' | 'retirement' | 'decision'

export function lanydStopReceiptPath(request: LanydManagedStopRequest, kind: ReceiptKind): string {
  const { transactionId, instance } = LanydManagedStopRequestSchema.parse(request)
  const suffix = kind === 'completed' ? '' : `.${kind}`
  return join(
    dirname(instance.lockPath),
    LANYD_STOP_RECEIPTS_DIRNAME,
    `${transactionId}${suffix}.json`
  )
}

/** Absent returns null; mismatched request receipts throw. */
export function readLanydStopReceipt<T extends { request: LanydManagedStopRequest }>(
  request: LanydManagedStopRequest,
  kind: ReceiptKind,
  schema: z.ZodType<T>
): T | null {
  const path = lanydStopReceiptPath(request, kind)
  try {
    if (!lstatSync(path).isFile()) {
      throw new Error('lanyd_stop_receipt_unverifiable')
    }
  } catch (error) {
    if (hasErrorCode(error, 'ENOENT')) {
      return null
    }
    throw error
  }
  const receipt = schema.parse(
    JSON.parse(readNodeFileSyncWithinLimit(path, RECEIPT_MAX_BYTES).buffer.toString('utf8'))
  )
  if (lanydManagedStopRequestKey(receipt.request) !== lanydManagedStopRequestKey(request)) {
    throw new Error('lanyd_stop_receipt_mismatch')
  }
  return receipt
}

function writeReceipt(request: LanydManagedStopRequest, kind: ReceiptKind, receipt: unknown): void {
  if (!writeDurableSecureJsonFile(lanydStopReceiptPath(request, kind), receipt)) {
    throw new Error('lanyd_stop_receipt_permissions_unconfirmed')
  }
}

export function readLanydCompletedStopReceipt(
  request: LanydManagedStopRequest
): LanydCompletedStopReceipt | null {
  return readLanydStopReceipt(request, 'completed', LanydCompletedStopReceiptSchema)
}

/** Persist only after proven exit and fsync even existing receipts.
 * Missing retirement records remain unverifiable. */
export function persistLanydCompletedStopReceipt(
  request: LanydManagedStopRequest,
  exitedAt: Date
): LanydCompletedStopReceipt {
  const parsed = LanydManagedStopRequestSchema.parse(request)
  const retirement = parsed.retireIdleDaemon
    ? (readLanydDaemonRetirementRecord(parsed)?.retirement ?? 'unverifiable')
    : undefined
  const receipt = readLanydCompletedStopReceipt(parsed) ?? {
    schemaVersion: 1 as const,
    kind: 'lanyd_managed_stop_completed' as const,
    request: parsed,
    exitedAt: exitedAt.toISOString(),
    ...(retirement ? { retirement } : {})
  }
  writeReceipt(parsed, 'completed', receipt)
  return receipt
}

export function readLanydDaemonRetirementRecord(
  request: LanydManagedStopRequest
): LanydDaemonRetirementRecord | null {
  return readLanydStopReceipt(request, 'retirement', LanydDaemonRetirementRecordSchema)
}

export function persistLanydDaemonRetirementRecord(
  request: LanydManagedStopRequest,
  outcome: Pick<LanydDaemonRetirementRecord, 'retirement' | 'liveSessions' | 'reason'>
): void {
  writeReceipt(request, 'retirement', {
    schemaVersion: 1,
    kind: 'lanyd_managed_stop_retirement',
    request: LanydManagedStopRequestSchema.parse(request),
    // Name fields explicitly; extra in-process fields would fail the strict schema.
    retirement: outcome.retirement,
    liveSessions: outcome.liveSessions,
    reason: outcome.reason
  })
}
