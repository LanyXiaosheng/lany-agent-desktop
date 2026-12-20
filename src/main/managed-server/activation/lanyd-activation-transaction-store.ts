import {
  lanydActivationTransactionPath,
  parseLanydActivationTransaction,
  serializeLanydActivationTransaction,
  type LanydActivationTransaction
} from './lanyd-activation-transaction'
import {
  readBoundedLanydRemoteRecord,
  writeAtomicLanydRemoteRecord
} from '../install/lanyd-remote-record-file'
import type { LanydRemoteExecTarget } from '../install/lanyd-remote-runtime-control'
import { currentLanydFence } from './lanyd-activation-fence-scope'

const LANYD_ACTIVATION_TRANSACTION_MAX_BYTES = 64 * 1024

type LanydActivationTransactionStoreOptions = LanydRemoteExecTarget & { remoteHome: string }

/** Only verified absence returns null; unreadable journals retain the fence. */
export async function readLanydActivationTransaction(
  options: LanydActivationTransactionStoreOptions
): Promise<LanydActivationTransaction | null> {
  const read = await readBoundedLanydRemoteRecord(
    options,
    lanydActivationTransactionPath(options.host, options.remoteHome),
    LANYD_ACTIVATION_TRANSACTION_MAX_BYTES
  )
  const parsed = parseLanydActivationTransaction(read.state === 'present' ? read.raw : null)
  if (parsed.state === 'unreadable') {
    throw new Error(`Cannot read this host's lanyd activation transaction: ${parsed.reason}`)
  }
  return parsed.state === 'ok' ? parsed.transaction : null
}

/** Stamp each write with its fence generation so release cannot delete another holder's journal. */
export function writeLanydActivationTransaction(
  options: LanydActivationTransactionStoreOptions,
  transaction: LanydActivationTransaction
): Promise<void> {
  const fenceToken = currentLanydFence()?.token
  return writeAtomicLanydRemoteRecord(
    options,
    lanydActivationTransactionPath(options.host, options.remoteHome),
    serializeLanydActivationTransaction(fenceToken ? { ...transaction, fenceToken } : transaction)
  )
}
