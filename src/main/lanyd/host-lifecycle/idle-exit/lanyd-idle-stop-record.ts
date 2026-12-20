// Consume clean idle-stop evidence once; discard failed stops so later crashes cannot inherit it.
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { readNodeFileSyncWithinLimit } from '../../../../shared/file-content/node-bounded-file-reader'
import { writeDurableSecureJsonFile } from '../../../../shared/secure-storage/secure-file'
import {
  LANYD_IDLE_STOP_RECORD_FILENAME,
  LanydIdleStopRecordSchema,
  type LanydIdleStopRecord
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-idle-exit'
import type { LanydIdleExitEvidence } from './lanyd-idle-exit-monitor'
import { hasErrorCode } from '../../../daemon/endpoint/identity/daemon-process-inspection'

const RECORD_MAX_BYTES = 16 * 1024

export function lanydIdleStopRecordPath(userDataPath: string): string {
  return join(userDataPath, LANYD_IDLE_STOP_RECORD_FILENAME)
}

export function writeLanydIdleStopRecord(
  userDataPath: string,
  evidence: LanydIdleExitEvidence,
  version: string
): void {
  const record: LanydIdleStopRecord = {
    schemaVersion: 1,
    kind: 'lanyd_idle_stop',
    pid: process.pid,
    version,
    quietSince: new Date(evidence.quietSince).toISOString(),
    stoppedAt: new Date(evidence.stoppedAt).toISOString(),
    idleTimeoutMs: evidence.timeoutMs
  }
  if (!writeDurableSecureJsonFile(lanydIdleStopRecordPath(userDataPath), record)) {
    throw new Error('lanyd_idle_stop_record_permissions_unconfirmed')
  }
}

export function consumeLanydIdleStopRecord(userDataPath: string): LanydIdleStopRecord | null {
  const path = lanydIdleStopRecordPath(userDataPath)
  let record: LanydIdleStopRecord | null = null
  try {
    const raw = readNodeFileSyncWithinLimit(path, RECORD_MAX_BYTES).buffer.toString('utf8')
    record = LanydIdleStopRecordSchema.parse(JSON.parse(raw))
  } catch (error) {
    if (hasErrorCode(error, 'ENOENT')) {
      return null
    }
    console.error('[lanyd] ignoring an unreadable idle-stop record:', error)
  }
  rmSync(path, { force: true })
  return record
}

export function discardLanydIdleStopRecord(userDataPath: string): void {
  rmSync(lanydIdleStopRecordPath(userDataPath), { force: true })
}
