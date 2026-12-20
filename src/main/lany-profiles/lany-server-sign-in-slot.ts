import {
  LANY_ACCOUNT_APPROVE_IN_BROWSER_RUNTIME_CAPABILITY,
  LANY_ACCOUNT_SERVER_SIGN_IN_RUNTIME_CAPABILITY
} from '../../shared/lany-account-runtime-capabilities'
import type { LanyServerSignIn } from './lany-server-sign-in'

export type LanyServerSignInSource = LanyServerSignIn | (() => Promise<LanyServerSignIn>)

let installedSource: LanyServerSignInSource | null = null
let resolvedInstance: LanyServerSignIn | null = null
let loadingPromise: Promise<LanyServerSignIn | null> | null = null
let generation = 0

/** One account per host process; the runtime advertises the capability only once installed. */
export function installLanyServerSignIn(server: LanyServerSignInSource | null): void {
  generation += 1
  resolvedInstance?.dispose()
  resolvedInstance = typeof server === 'function' ? null : server
  installedSource = server
  loadingPromise = null
}

export function getLanyServerSignIn(): LanyServerSignIn | null {
  return resolvedInstance
}

export function resolveLanyServerSignIn(): Promise<LanyServerSignIn | null> {
  if (resolvedInstance) {
    return Promise.resolve(resolvedInstance)
  }
  const source = installedSource
  if (!source) {
    return Promise.resolve(null)
  }
  if (typeof source !== 'function') {
    resolvedInstance = source
    return Promise.resolve(source)
  }
  if (!loadingPromise) {
    const loadGeneration = generation
    const loading = source()
      .then((instance) => {
        if (generation !== loadGeneration) {
          instance.dispose()
          return resolvedInstance
        }
        resolvedInstance = instance
        return instance
      })
      .catch((error) => {
        if (loadingPromise === loading) {
          loadingPromise = null
        }
        throw error
      })
    loadingPromise = loading
  }
  return loadingPromise
}

export function hasLanyServerSignInInstalled(): boolean {
  return installedSource !== null
}

/** Only a host that installed its account sign-in can be signed in by a client. */
export function lanyAccountRuntimeCapabilities(): string[] {
  return installedSource
    ? [
        LANY_ACCOUNT_SERVER_SIGN_IN_RUNTIME_CAPABILITY,
        LANY_ACCOUNT_APPROVE_IN_BROWSER_RUNTIME_CAPABILITY
      ]
    : []
}
