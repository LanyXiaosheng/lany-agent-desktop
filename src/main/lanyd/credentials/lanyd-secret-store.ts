// Always report available to prevent plaintext fallback; throw on seal/unseal when the key is unavailable.
import type { SecretStore } from '../../../shared/secure-storage/secret-store'
import { sweepStaleRecordStaging } from './lanyd-secret-key-record'
import {
  lanydSecretStatePath,
  resolveState,
  type LanydSecretStorePrepareOptions,
  type StoreState
} from './lanyd-secret-key-resolution'
import { openLanydSecret, sealLanydSecret } from './lanyd-secret-sealing'
import { describeLanydHostKeyGap } from './lanyd-secret-protection-gap'

export type LanydSecretStore = SecretStore & {
  prepare(options: LanydSecretStorePrepareOptions): Promise<boolean>
}

export function createLanydSecretStore(
  log: (message: string) => void = (message) => console.warn(message)
): LanydSecretStore {
  let state: StoreState = { kind: 'pending' }
  const readyKey = (): Buffer => {
    if (state.kind === 'ready') {
      return state.key
    }
    throw new Error(
      state.kind === 'unavailable'
        ? state.message
        : 'lanyd_secret_store_not_prepared — the headless secret store has not loaded its key yet'
    )
  }
  return {
    isEncryptionAvailable: () => state.kind !== 'plaintext',
    encryptString: (plainText) => sealLanydSecret(readyKey(), plainText),
    decryptString: (cipher) => openLanydSecret(readyKey(), cipher),
    describeProtectionGap: () => {
      switch (state.kind) {
        case 'ready':
          return state.gap
        case 'unavailable':
          return state.message
        case 'plaintext':
          return state.reason
        case 'pending':
          return "Lany Agent's headless server has not loaded its credential key yet."
      }
    },
    describeSealing: () => {
      switch (state.kind) {
        case 'ready':
          return { kind: 'host-key', warning: state.gap ?? describeLanydHostKeyGap(false) }
        case 'unavailable':
          return { kind: 'none', reason: state.message }
        case 'plaintext':
          return { kind: 'none', reason: state.reason }
        case 'pending':
          return {
            kind: 'none',
            reason: "Lany Agent's headless server has not loaded its credential key yet."
          }
      }
    },
    async prepare(next) {
      sweepStaleRecordStaging(lanydSecretStatePath(next))
      state = await resolveState(next, log)
      return state.kind === 'ready'
    }
  }
}
