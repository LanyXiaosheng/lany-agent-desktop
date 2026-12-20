// Readiness and instance-lock records must agree before the slot's own build requests a stop.
import { randomUUID } from 'node:crypto'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import {
  selectLanydSlotEntryCommand,
  selectLanydSlotRuntimeCommand
} from '../install/lanyd-remote-runtime'
import { readWindowsLanydSlotEntry } from '../install/lanyd-remote-launch-windows'
import {
  parseLanydReadinessWaitOutput,
  readLanydReadinessNowCommand
} from '../install/lanyd-remote-readiness-wait'
import { execLanydRemote } from '../install/lanyd-remote-runtime-control'
import { readBoundedLanydRemoteRecord } from '../install/lanyd-remote-record-file'
import { lanydSlotDir, type LanydSlotOptions } from '../activation/lanyd-recovery-slot'
import { isWindowsRemoteHost, joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'
import {
  lanydWindowsNodeCommandLine,
  lanydWindowsSlotOpCommand,
  readLanydWindowsEncodedAnswer
} from '../install/lanyd-remote-windows-node'
import { LANYD_WINDOWS_RUNTIME_MARKER } from '../host-state/lanyd-windows-host-script'
import { LANYD_LOCK_FILE_NAME } from '../../lanyd/instance-lock/lanyd-instance-lock'
import { parseLanydInstanceLockRecord } from '../../lanyd/instance-lock/lanyd-instance-lock-record'
import {
  LANYD_CANCEL_MANAGED_STOP_FLAG,
  LANYD_COMPLETE_MANAGED_STOP_FLAG,
  LANYD_MANAGED_STOP_REQUEST_FILE_FLAG,
  LANYD_STOP_REQUESTS_CAPABILITY,
  LanydManagedStopCancellationSchema,
  LanydManagedStopCompletionSchema,
  type LanydManagedStopCancellation,
  type LanydManagedStopCompletion,
  type LanydManagedStopContext,
  type LanydManagedStopRequest
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'

const LOCK_RECORD_MAX_BYTES = 64 * 1024

export class LanydManagedStopDispatchExpiredError extends Error {
  constructor() {
    super('The admission fence went stale before the stop could be sent. Lanyd keeps serving.')
  }
}

export function createLanydManagedStopRequest(
  context: LanydManagedStopContext,
  transactionId: string,
  admissionDeadline?: number
): LanydManagedStopRequest {
  const request = { ...context, transactionId, retireIdleDaemon: true as const }
  return admissionDeadline === undefined
    ? { ...request, schemaVersion: 1 }
    : { ...request, schemaVersion: 2, admissionDeadline }
}

export type LanydManagedStopTarget =
  | { state: 'ready'; context: LanydManagedStopContext; fencedManagedStop: boolean }
  | { state: 'refused'; verdict: 'unverifiable'; code: string; reason: string }

function refused(code: string, reason: string): LanydManagedStopTarget {
  return { state: 'refused', verdict: 'unverifiable', code, reason }
}

export async function readRemoteLanydManagedStopTarget(
  options: LanydSlotOptions,
  version: string
): Promise<LanydManagedStopTarget> {
  const slotDir = lanydSlotDir(options, version)
  const readiness = parseLanydReadinessWaitOutput(
    options.host,
    await execLanydRemote(options, readLanydReadinessNowCommand(options.host, slotDir))
  )
  if (readiness.state !== 'ready' || !readiness.readiness.health) {
    return refused(
      'lanyd_managed_stop_readiness_unverifiable',
      `lanyd ${version} has no readable readiness record, so the running instance is unknown.`
    )
  }
  const { health, runtimeId } = readiness.readiness
  if (health.stopRequests !== LANYD_STOP_REQUESTS_CAPABILITY) {
    return refused(
      'lanyd_managed_stop_unsupported',
      `lanyd ${version} predates managed stop requests; it can only be stopped by signal.`
    )
  }
  const lockPath = joinRemotePath(options.host, options.userDataDir, LANYD_LOCK_FILE_NAME)
  const lockRead = await readBoundedLanydRemoteRecord(options, lockPath, LOCK_RECORD_MAX_BYTES)
  const lock = lockRead.state === 'present' ? parseLanydInstanceLockRecord(lockRead.raw) : null
  if (!lock || lock.pid !== health.pid || !runtimeId) {
    return refused(
      'lanyd_managed_stop_instance_unverifiable',
      `The instance lock does not name the lanyd ${version} that published readiness.`
    )
  }
  return {
    state: 'ready',
    fencedManagedStop: health.fencedManagedStop === true,
    context: {
      version,
      runtimeId,
      instance: {
        pid: lock.pid,
        startedAtMs: lock.startedAtMs,
        // Newer slots use boot/start ticks to avoid wall-clock drift; older readers drop them.
        ...(lock.linuxStartTicks && lock.bootId
          ? { linuxStartTicks: lock.linuxStartTicks, bootId: lock.bootId }
          : {}),
        nonce: lock.nonce,
        lockPath
      }
    }
  }
}

export async function completeRemoteLanydManagedStop(
  options: LanydSlotOptions,
  request: LanydManagedStopRequest,
  stillFenced?: () => boolean
): Promise<LanydManagedStopCompletion> {
  const beforeDispatch =
    stillFenced &&
    (() => {
      if (!stillFenced()) {
        throw new LanydManagedStopDispatchExpiredError()
      }
    })
  return LanydManagedStopCompletionSchema.parse(
    await runSlotCommand(options, request, LANYD_COMPLETE_MANAGED_STOP_FLAG, beforeDispatch)
  )
}

export async function cancelRemoteLanydManagedStop(
  options: LanydSlotOptions,
  request: LanydManagedStopRequest
): Promise<LanydManagedStopCancellation> {
  return LanydManagedStopCancellationSchema.parse(
    await runSlotCommand(options, request, LANYD_CANCEL_MANAGED_STOP_FLAG)
  )
}

// The slot's own build owns its stop-request format.
async function runSlotCommand(
  options: LanydSlotOptions,
  request: LanydManagedStopRequest,
  flag: string,
  beforeDispatch?: () => void
): Promise<unknown> {
  const slotDir = lanydSlotDir(options, request.version)
  const output = isWindowsRemoteHost(options.host)
    ? await runWindowsSlotCommand(options, slotDir, request, flag, beforeDispatch)
    : await execLanydRemote(
        options,
        `${selectLanydSlotRuntimeCommand(options.host, slotDir, options.nodePath)} && ` +
          `${selectLanydSlotEntryCommand(options.host, slotDir)}; ` +
          `unset BUN_BE_BUN BUN_OPTIONS; ` +
          `"$lanyd_runtime" \${lanyd_entry:+"$lanyd_entry"} ${flag} ${quotePosixShell(JSON.stringify(request))}`,
        options.signal,
        beforeDispatch
      )
  const line = output
    .trim()
    .split('\n')
    .findLast((candidate) => candidate.trim().startsWith('{'))
  if (!line) {
    throw new Error('lanyd managed stop command returned no verifiable answer')
  }
  const parsed: unknown = JSON.parse(line)
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('lanyd managed stop command returned no verifiable answer')
  }
  if (!('transactionId' in parsed) || parsed.transactionId !== request.transactionId) {
    throw new Error('lanyd managed stop command answered another transaction')
  }
  if (
    request.schemaVersion === 2 &&
    (!('schemaVersion' in parsed) ||
      parsed.schemaVersion !== 2 ||
      !('admissionDeadline' in parsed) ||
      parsed.admissionDeadline !== request.admissionDeadline)
  ) {
    throw new Error('lanyd managed stop command did not confirm the admission deadline')
  }
  if (
    request.schemaVersion === 2 &&
    flag === LANYD_CANCEL_MANAGED_STOP_FLAG &&
    (!('outcome' in parsed) || (parsed.outcome !== 'canceled' && parsed.outcome !== 'dispatched'))
  ) {
    throw new Error('lanyd managed stop command did not confirm the stop decision')
  }
  return parsed
}

// Stage JSON on Windows to avoid two command-line quoting layers.
async function runWindowsSlotCommand(
  options: LanydSlotOptions,
  slotDir: string,
  request: LanydManagedStopRequest,
  flag: string,
  beforeDispatch?: () => void
): Promise<string> {
  const slotAnswer = await execLanydRemote(
    options,
    lanydWindowsSlotOpCommand(options.host, slotDir, 'slot-runtime', [slotDir])
  )
  const runtime = readLanydWindowsEncodedAnswer(slotAnswer, LANYD_WINDOWS_RUNTIME_MARKER)
  if (!runtime) {
    throw new Error('The Windows host did not name the runtime this lanyd slot needs.')
  }
  const entry = readWindowsLanydSlotEntry(slotAnswer, options.host, slotDir)
  const staged = joinRemotePath(options.host, slotDir, `.lanyd-stop-command-${randomUUID()}.json`)
  let removeStaged = true
  try {
    await options.conn.writeFile(staged, JSON.stringify(request), {
      hostPlatform: options.host,
      signal: options.signal
    })
    return await execLanydRemote(
      options,
      lanydWindowsNodeCommandLine(runtime, [
        ...(entry ? [entry] : []),
        flag,
        LANYD_MANAGED_STOP_REQUEST_FILE_FLAG,
        staged
      ]),
      options.signal,
      beforeDispatch
    )
  } catch (error) {
    // Unconfirmed commands may still be reading the staged request.
    removeStaged = !isUnconfirmedSshCommandTermination(error)
    throw error
  } finally {
    if (removeStaged) {
      await execLanydRemote(
        options,
        lanydWindowsSlotOpCommand(options.host, slotDir, 'remove-file', [staged])
      ).catch(() => {})
    }
  }
}
