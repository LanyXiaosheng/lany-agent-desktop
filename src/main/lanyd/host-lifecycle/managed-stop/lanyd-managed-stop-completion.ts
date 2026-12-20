// Request shutdown without signaling; only kernel identity, owner change or PID absence proves exit.
import { setTimeout as delay } from 'node:timers/promises'
import { writeDurableSecureJsonFile } from '../../../../shared/secure-storage/secure-file'
import {
  LanydManagedStopRequestSchema,
  lanydManagedStopRequestKey,
  type LanydManagedStopInstance,
  type LanydManagedStopRequest,
  type LanydManagedStopVerdict
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import {
  compareLanydProcessIdentity,
  recordedLanydProcessIncarnation,
  type LanydProcessIdentityReaders,
  type LanydRecordedIdentity
} from '../../instance-lock/lanyd-process-start-time'
import { getPsProcessIdentityAsync } from '../../../daemon/endpoint/identity/daemon-process-identity-query'
import {
  hasErrorCode,
  inspectProcessSignal
} from '../../../daemon/endpoint/identity/daemon-process-inspection'
import { persistLanydCompletedStopReceipt } from './lanyd-completed-stop-receipt'
import { readLanydManagedStopDecision } from './lanyd-managed-stop-decision'
import { withdrawLanydManagedStopRequest } from './lanyd-managed-stop-cancellation'
import {
  lanydInstanceLockNames,
  lanydManagedStopRequestPath,
  readLanydInstanceLockNaming,
  readLanydManagedStopRequest
} from './lanyd-managed-stop-request'
import {
  LANYD_STOP_COMPLETION_POLL_ATTEMPTS,
  LANYD_STOP_COMPLETION_POLL_MS
} from './lanyd-stop-deadlines'

type LanydProcessProbe = (pid: number) => 'alive' | 'missing' | 'unverifiable'

export type LanydManagedStopCompletionOptions = LanydProcessIdentityReaders & {
  probeProcess?: LanydProcessProbe
  sleep?: () => Promise<void>
  attempts?: number
  now?: () => Date
}

function defaultProbe(pid: number): ReturnType<LanydProcessProbe> {
  const signal = inspectProcessSignal(pid)
  // EPERM proves some process holds the PID; it cannot prove ours exited.
  return signal === 'occupied' ? 'alive' : signal === 'missing' ? 'missing' : 'unverifiable'
}

async function observeInstance(
  instance: LanydManagedStopInstance,
  recorded: LanydRecordedIdentity,
  options: LanydManagedStopCompletionOptions
): Promise<LanydManagedStopVerdict> {
  const probe = (options.probeProcess ?? defaultProbe)(instance.pid)
  if (probe !== 'alive') {
    return probe === 'missing' ? 'exited' : 'unverifiable'
  }
  // macOS reads start time by forking setuid ps: run it async so polls never block this loop.
  // Linux procfs, Windows kernel reads and recorded incarnations stay with the sync readers.
  const startedAtMs =
    process.platform !== 'darwin' ||
    options.startedAtMs ||
    recordedLanydProcessIncarnation(recorded)
      ? undefined
      : ((await getPsProcessIdentityAsync(instance.pid))?.startedAtMs ?? null)
  // Wall-clock drift alone cannot prove PID reuse.
  const identity = compareLanydProcessIdentity(
    instance.pid,
    recorded,
    startedAtMs === undefined ? options : { ...options, startedAtMs: () => startedAtMs }
  )
  return identity === 'differs' ? 'exited' : identity === 'unproven' ? 'unverifiable' : 'live'
}

/** Recover incarnation data from the lock for older clients that omit it. */
function recordedIdentity(instance: LanydManagedStopInstance): LanydRecordedIdentity {
  if (recordedLanydProcessIncarnation(instance)) {
    return instance
  }
  let record: LanydRecordedIdentity | null = null
  try {
    record = readLanydInstanceLockNaming(instance)
  } catch {
    return instance
  }
  if (!record) {
    return instance
  }
  return { ...instance, ...recordedLanydProcessIncarnation(record), identity: record.identity }
}

export async function completeLanydManagedStop(
  input: LanydManagedStopRequest,
  options: LanydManagedStopCompletionOptions = {}
): Promise<LanydManagedStopVerdict> {
  const request = LanydManagedStopRequestSchema.parse(input)
  const attempts = options.attempts ?? LANYD_STOP_COMPLETION_POLL_ATTEMPTS
  if (!Number.isSafeInteger(attempts) || attempts < 1 || attempts > 240) {
    throw new Error('lanyd_managed_stop_invalid_attempts')
  }
  const completed = (): 'exited' => {
    persistLanydCompletedStopReceipt(request, (options.now ?? (() => new Date()))())
    return 'exited'
  }
  const recorded = recordedIdentity(request.instance)
  let verdict = await observeInstance(request.instance, recorded, options)
  if (verdict !== 'live') {
    return verdict === 'exited' ? completed() : verdict
  }
  if (!lockStillNamesInstance(request.instance)) {
    // A live process that relinquished its lock is no longer ours to address.
    return 'unverifiable'
  }
  if (readLanydManagedStopDecision(request) === 'canceled') {
    return 'live'
  }
  const requestPath = lanydManagedStopRequestPath(request.instance)
  if (!existingRequestMatches(requestPath, request)) {
    return 'unverifiable'
  }
  if (!writeDurableSecureJsonFile(requestPath, request)) {
    throw new Error('lanyd_managed_stop_request_permissions_unconfirmed')
  }
  // A cancel between the first check and write had no request file to remove.
  if (readLanydManagedStopDecision(request) === 'canceled') {
    withdrawLanydManagedStopRequest(request)
    return 'live'
  }
  for (let attempt = 0; attempt < attempts; attempt++) {
    await (options.sleep ?? (() => delay(LANYD_STOP_COMPLETION_POLL_MS)))()
    verdict = await observeInstance(request.instance, recorded, options)
    if (verdict !== 'live') {
      return verdict === 'exited' ? completed() : verdict
    }
  }
  return 'live'
}

function lockStillNamesInstance(instance: LanydManagedStopInstance): boolean {
  try {
    return lanydInstanceLockNames(instance)
  } catch {
    return false
  }
}

function existingRequestMatches(path: string, request: LanydManagedStopRequest): boolean {
  try {
    return (
      lanydManagedStopRequestKey(readLanydManagedStopRequest(path)) ===
      lanydManagedStopRequestKey(request)
    )
  } catch (error) {
    return hasErrorCode(error, 'ENOENT')
  }
}
