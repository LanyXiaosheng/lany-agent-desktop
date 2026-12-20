import { createHash } from 'node:crypto'
import { lstatSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { readNodeFileSyncWithinLimit } from '../../../../shared/file-content/node-bounded-file-reader'
import {
  LANYD_MANAGED_STOP_REQUEST_MAX_BYTES,
  LANYD_MANAGED_STOP_REQUEST_PREFIX,
  LanydManagedStopRequestSchema,
  type LanydManagedStopContext,
  type LanydManagedStopInstance,
  type LanydManagedStopRequest
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import {
  readLanydInstanceLockRecord,
  type LanydLockRecord
} from '../../instance-lock/lanyd-instance-lock-record'

/** Nonce-scoped paths prevent requests from addressing a previous instance. */
export function lanydManagedStopRequestPath(instance: LanydManagedStopInstance): string {
  const digest = createHash('sha256').update(instance.nonce).digest('hex')
  return join(dirname(instance.lockPath), `${LANYD_MANAGED_STOP_REQUEST_PREFIX}.${digest}`)
}

export function readLanydManagedStopRequest(path: string): LanydManagedStopRequest {
  if (!lstatSync(path).isFile()) {
    throw new Error('lanyd_managed_stop_request_not_regular_file')
  }
  const { buffer } = readNodeFileSyncWithinLimit(path, LANYD_MANAGED_STOP_REQUEST_MAX_BYTES)
  return LanydManagedStopRequestSchema.parse(JSON.parse(buffer.toString('utf8')))
}

function sameLanydManagedStopInstance(
  left: LanydManagedStopInstance,
  right: Pick<LanydManagedStopInstance, 'pid' | 'startedAtMs' | 'nonce'>
): boolean {
  return (
    left.pid === right.pid && left.startedAtMs === right.startedAtMs && left.nonce === right.nonce
  )
}

export function lanydInstanceLockNames(instance: LanydManagedStopInstance): boolean {
  return readLanydInstanceLockNaming(instance) !== null
}

export function readLanydInstanceLockNaming(
  instance: LanydManagedStopInstance
): LanydLockRecord | null {
  if (!lstatSync(instance.lockPath).isFile()) {
    return null
  }
  const record = readLanydInstanceLockRecord(instance.lockPath)
  return record !== null && sameLanydManagedStopInstance(instance, record) ? record : null
}

export function validateLanydManagedStopRequest(
  context: LanydManagedStopContext,
  requestPath: string
): LanydManagedStopRequest {
  const request = readLanydManagedStopRequest(requestPath)
  if (
    request.version !== context.version ||
    request.runtimeId !== context.runtimeId ||
    // Windows clients and servers may use different separators for the same lock.
    resolve(request.instance.lockPath) !== resolve(context.instance.lockPath) ||
    !sameLanydManagedStopInstance(request.instance, context.instance)
  ) {
    throw new Error('lanyd_managed_stop_request_identity_mismatch')
  }
  if (!lanydInstanceLockNames(context.instance)) {
    throw new Error('lanyd_managed_stop_instance_lock_changed')
  }
  return request
}
