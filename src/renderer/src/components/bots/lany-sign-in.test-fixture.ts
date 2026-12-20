// This window's Lany Agent account, signed in or out, for tests and screenshots of what waits on sign-in.
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import type { LanyProfileAuthStatus } from '../../../../shared/lany-profiles/lany-profiles'
import type { NativeChatBotKickoffView } from '../native-chat/native-chat-bot-kickoff-view'

export const LANY_CONNECTED: LanyProfileAuthStatus = {
  activeProfileId: 'p1',
  configured: true,
  state: 'connected',
  persistence: 'encrypted'
}
export const LANY_SIGNED_OUT: LanyProfileAuthStatus = { ...LANY_CONNECTED, state: 'local' }

/** Sign in as the browser would finish it: `before` runs, then the window is signed in. */
export function lanySignIn(before?: () => unknown): AppState['connectCurrentLanyProfile'] {
  return async () => {
    await before?.()
    useAppStore.setState({ lanyProfileAuthStatus: LANY_CONNECTED })
    return { status: 'connected', auth: LANY_CONNECTED, activeProfileId: 'p1', profiles: [] }
  }
}

/** A bot chat that takes every send. */
export function chatTakingSends(
  send: (text: string) => Promise<boolean>
): NativeChatBotKickoffView {
  return {
    live: false,
    send,
    sendBlockedReason: () => undefined,
    bot: null,
    sessionId: 'chat-1',
    firstScreen: null,
    firstKickoffId: null
  }
}
