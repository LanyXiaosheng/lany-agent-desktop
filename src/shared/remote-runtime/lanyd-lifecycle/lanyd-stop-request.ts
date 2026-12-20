/** Stop files reach only the watching lanyd; signals from stale PID records could stop an unrelated reused process. */
import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { openEnum } from '../../validation/zod-salvage'

/** Plain request in the slot directory: the same graceful stop as SIGTERM. */
export const LANYD_STOP_REQUEST_FILENAME = '.lanyd-stop-request'
/** Prefix of an instance-bound request in the data root; older listeners never match it. */
export const LANYD_MANAGED_STOP_REQUEST_PREFIX = '.lanyd-managed-stop-request'
export const LANYD_MANAGED_STOP_REQUEST_MAX_BYTES = 32 * 1024
export const LANYD_STOP_RECEIPTS_DIRNAME = 'lanyd-stop-receipts'
export const LANYD_COMPLETE_MANAGED_STOP_FLAG = '--complete-managed-stop'
/** Names a staged request file instead of inline JSON; Windows hosts never put the JSON on argv. */
export const LANYD_MANAGED_STOP_REQUEST_FILE_FLAG = '--request-file'

/** One lanyd process: its PID, start time, and the instance lock record it published. */
export const LanydManagedStopInstanceSchema = lazyZodSchema(() =>
  z.object({
    pid: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    startedAtMs: z.number().finite().nonnegative().nullable(),
    /** Linux only, copied from the lock; older clients omit it and older slots drop it. */
    linuxStartTicks: z.string().regex(/^\d+$/).max(32).optional().catch(undefined),
    bootId: z.string().min(1).max(255).optional().catch(undefined),
    nonce: z.string().min(1).max(255),
    lockPath: z.string().min(1).max(4096)
  })
)

// A distinct version prevents an older reader from dropping the fence when it recovers a request.
export const LanydManagedStopRequestSchema = lazyZodSchema(() =>
  z
    .object({
      schemaVersion: z.union([z.literal(1), z.literal(2)]),
      transactionId: z.uuid(),
      version: z.string().min(1).max(255),
      runtimeId: z.string().min(1).max(255),
      instance: LanydManagedStopInstanceSchema,
      /** Host-clock expiry of the census admission fence owned by this transaction. */
      admissionDeadline: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
      /** Best effort: also retire the terminal daemon if it is provably idle. Never blocks the stop. */
      retireIdleDaemon: z.literal(true).optional()
    })
    .refine(
      (request) => (request.schemaVersion === 2) === (request.admissionDeadline !== undefined)
    )
)

export type LanydManagedStopInstance = z.infer<typeof LanydManagedStopInstanceSchema>
export type LanydManagedStopRequest = z.infer<typeof LanydManagedStopRequestSchema>

/** Equality key for a request; omits the incarnation, which an older client recovering it drops. */
export function lanydManagedStopRequestKey(request: LanydManagedStopRequest): string {
  const { instance, ...rest } = LanydManagedStopRequestSchema.parse(request)
  const { linuxStartTicks: _ticks, bootId: _bootId, ...bound } = instance
  return JSON.stringify({ ...rest, instance: bound })
}
/** What a stopping lanyd must match before a managed request may stop it. */
export type LanydManagedStopContext = Omit<
  LanydManagedStopRequest,
  'schemaVersion' | 'transactionId' | 'admissionDeadline'
>

const STOP_VERDICTS = ['live', 'unverifiable', 'exited'] as const
const RETIREMENT_VERDICTS = ['retired', 'live', 'unverifiable'] as const

/** The execution host's verdict; `exited` only on proof, never on silence. */
export const LanydManagedStopVerdictSchema = lazyZodSchema(() => z.enum(STOP_VERDICTS))

/** `retired` only when the daemon accepted; a busy daemon stays up and keeps its terminals. */
export const LanydDaemonRetirementVerdictSchema = lazyZodSchema(() => z.enum(RETIREMENT_VERDICTS))

// Read by clients older than the slot that printed them: unknown fields and arms degrade.
export const LanydManagedStopCompletionSchema = lazyZodSchema(() =>
  z.object({
    ...LanydManagedStopRequestSchema.shape,
    kind: z.literal('lanyd_managed_stop_completion'),
    verdict: openEnum(STOP_VERDICTS, 'unverifiable'),
    receiptPersisted: z.boolean(),
    /** For a request that asked to retire the daemon, the outcome its receipt recorded. */
    retirement: openEnum(RETIREMENT_VERDICTS, 'unverifiable').optional()
  })
)

/** What the stopping lanyd observed about its daemon, written before it exits. */
export const LanydDaemonRetirementRecordSchema = lazyZodSchema(() =>
  z.strictObject({
    schemaVersion: z.literal(1),
    kind: z.literal('lanyd_managed_stop_retirement'),
    request: LanydManagedStopRequestSchema,
    retirement: LanydDaemonRetirementVerdictSchema,
    liveSessions: z.number().int().nonnegative().nullable(),
    reason: z.string().max(4096).nullable()
  })
)

export const LanydCompletedStopReceiptSchema = lazyZodSchema(() =>
  z.strictObject({
    schemaVersion: z.literal(1),
    kind: z.literal('lanyd_managed_stop_completed'),
    request: LanydManagedStopRequestSchema,
    exitedAt: z.iso.datetime({ offset: true }),
    /** Present only when the request asked to retire the daemon. */
    retirement: LanydDaemonRetirementVerdictSchema.optional()
  })
)

export type LanydManagedStopVerdict = z.infer<typeof LanydManagedStopVerdictSchema>
export type LanydManagedStopCompletion = z.infer<typeof LanydManagedStopCompletionSchema>
export type LanydCompletedStopReceipt = z.infer<typeof LanydCompletedStopReceiptSchema>
export type LanydDaemonRetirementVerdict = z.infer<typeof LanydDaemonRetirementVerdictSchema>
export type LanydDaemonRetirementRecord = z.infer<typeof LanydDaemonRetirementRecordSchema>

export const LANYD_CANCEL_MANAGED_STOP_FLAG = '--cancel-managed-stop'
/** Readiness `health.stopRequests`: this build consumes stop files and both commands above. */
export const LANYD_STOP_REQUESTS_CAPABILITY = 1

/** Exclusive per-transaction creation ensures only lanyd dispatch or client cancellation can win. */
export const LanydManagedStopDecisionSchema = lazyZodSchema(() =>
  z.strictObject({
    schemaVersion: z.literal(1),
    kind: z.literal('lanyd_managed_stop_decision'),
    request: LanydManagedStopRequestSchema,
    decision: z.enum(['dispatched', 'canceled'])
  })
)

/** `dispatched` means lanyd already acted on the request; the caller must await its exit. */
export const LanydManagedStopCancellationSchema = lazyZodSchema(() =>
  z.object({
    ...LanydManagedStopRequestSchema.shape,
    kind: z.literal('lanyd_managed_stop_cancellation'),
    // Unknown degrades to `dispatched`: the caller then awaits exit rather than assume a cancel.
    outcome: openEnum(['canceled', 'dispatched'], 'dispatched')
  })
)

export type LanydManagedStopDecision = z.infer<typeof LanydManagedStopDecisionSchema>
export type LanydManagedStopCancellation = z.infer<typeof LanydManagedStopCancellationSchema>
