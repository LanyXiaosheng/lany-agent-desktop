// Unreadable activation records must fail closed; treating them as absent could overwrite a live install and its rollback target.
import type { LanydHostTransport } from '../install/lanyd-host-transport'
import { RELAY_REMOTE_DIR } from '../install/remote-install-root'
import {
  LANYD_ACTIVATION_FILENAME,
  emptyLanydActivationRecord,
  parseLanydActivationRecord,
  parseLanydActivationRecordStrict,
  serializeLanydActivationRecord,
  type LanydActivationReadResult,
  type LanydActivationRecord
} from './lanyd-activation-record'
import { joinRemotePath, type RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import {
  readBoundedLanydRemoteRecord,
  writeAtomicLanydRemoteRecord
} from '../install/lanyd-remote-record-file'

const LANYD_ACTIVATION_RECORD_MAX_BYTES = 64 * 1024

type ActivationRecordTarget = {
  conn: LanydHostTransport
  host: RemoteHostPlatform
  remoteHome: string
  signal?: AbortSignal
}

export function lanydActivationPath(host: RemoteHostPlatform, remoteHome: string): string {
  return joinRemotePath(host, remoteHome, RELAY_REMOTE_DIR, LANYD_ACTIVATION_FILENAME)
}

async function readActivationRecordState(
  options: ActivationRecordTarget
): Promise<LanydActivationReadResult> {
  const read = await readBoundedLanydRemoteRecord(
    options,
    lanydActivationPath(options.host, options.remoteHome),
    LANYD_ACTIVATION_RECORD_MAX_BYTES
  )
  return read.state === 'absent' ? read : parseLanydActivationRecord(read.raw)
}

export async function readLanydActivationRecord(
  options: ActivationRecordTarget
): Promise<LanydActivationRecord> {
  const parsed = await readActivationRecordState(options)
  if (parsed.state === 'ok') {
    return parsed.record
  }
  if (parsed.state === 'unreadable') {
    throw new Error(`Cannot read this host's lanyd activation record: ${parsed.reason}`)
  }
  return emptyLanydActivationRecord()
}

/** For a supervisor boot: only a missing file or an explicit null means nothing is active. */
export async function readLanydActivationRecordStrict(
  options: ActivationRecordTarget
): Promise<LanydActivationRecord> {
  const path = lanydActivationPath(options.host, options.remoteHome)
  const read = await readBoundedLanydRemoteRecord(options, path, LANYD_ACTIVATION_RECORD_MAX_BYTES)
  if (read.state === 'absent') {
    return emptyLanydActivationRecord()
  }
  const parsed = parseLanydActivationRecordStrict(read.raw)
  if (parsed.state !== 'ok') {
    throw new Error(
      `The activation record at ${path} is malformed (${parsed.state === 'absent' ? 'empty' : parsed.reason}).`
    )
  }
  return parsed.record
}

/** Refuse replacement of unreadable records, including schemas written by newer clients. */
export async function writeLanydActivationRecord(
  options: ActivationRecordTarget,
  record: LanydActivationRecord
): Promise<void> {
  const existing = await readActivationRecordState(options)
  if (existing.state === 'unreadable') {
    throw new Error(`Refusing to overwrite this host's lanyd activation record: ${existing.reason}`)
  }
  await writeAtomicLanydRemoteRecord(
    options,
    lanydActivationPath(options.host, options.remoteHome),
    serializeLanydActivationRecord(record)
  )
}
