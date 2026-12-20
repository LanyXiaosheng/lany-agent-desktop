// Whether a bot's Lany Agent Cloud features wait on this window's Lany Agent sign-in.
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useBotHostConnectorStatus } from '@/lib/bot-catalog'
import { lanyCloudNeedsSignIn } from '../../../../shared/bots/host-lany-sign-in'
import type { LanyProfileAuthStatus } from '../../../../shared/lany-profiles/lany-profiles'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'

function signedOut(status: LanyProfileAuthStatus | null): boolean {
  return status?.state === 'local' || status?.state === 'reconnect-required'
}

/** `useLanyCloudSignedOut` for code outside React. */
export function readLanyCloudSignedOut(hostId: ExecutionHostId = LOCAL_EXECUTION_HOST_ID): boolean {
  return (
    hostId === LOCAL_EXECUTION_HOST_ID && signedOut(useAppStore.getState().lanyProfileAuthStatus)
  )
}

/**
 * Whether Lany Agent Cloud features of `hostId`'s bots wait on this window's sign-in. Only this computer's:
 * Sign in here signs in this desktop, never a paired server.
 */
export function useLanyCloudSignedOut(hostId: ExecutionHostId = LOCAL_EXECUTION_HOST_ID): boolean {
  return useAppStoreKey(
    'lanyProfileAuthStatus',
    (lanyProfileAuthStatus) =>
      hostId === LOCAL_EXECUTION_HOST_ID && signedOut(lanyProfileAuthStatus)
  )
}

/**
 * Whether this computer's bots wait on its Lany Agent sign-in: signed out, or signed in with a sign-in Lany Agent
 * Cloud refuses (its bots.list connector status), which only signing in again fixes.
 */
export function useLanyCloudNeedsSignIn(): boolean {
  const signedOut = useLanyCloudSignedOut(LOCAL_EXECUTION_HOST_ID)
  const connector = useBotHostConnectorStatus(LOCAL_EXECUTION_HOST_ID)
  return signedOut || lanyCloudNeedsSignIn(connector)
}
