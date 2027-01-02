import type { NativeChatTextBlock } from '../../../../../../shared/native-chat/native-chat-types'

export type CodexStartupWarning =
  | { kind: 'ignored'; count: number }
  | { kind: 'experimental'; features: string }

/** Only compact known startup notices. Never hide a failure or infer one from provider prose. */
export function codexStartupWarning(block: NativeChatTextBlock): CodexStartupWarning | null {
  const frame = block.providerFrame
  if (
    block.tone !== 'warning' ||
    block.failure ||
    block.lanyStop ||
    block.presentation !== undefined ||
    frame?.provider !== 'codex' ||
    (frame.kind !== 'notification:configWarning' && frame.kind !== 'notification:warning')
  ) {
    return null
  }
  const text = block.text.trim()
  const ignored = /^Codex is ignoring (\d+) unrecognized configuration settings?\b/.exec(text)
  if (ignored) {
    return { kind: 'ignored', count: Number(ignored[1]) }
  }
  const experimental = /^Under-development features enabled:\s*([^\r\n]+?)(?:\.(?:\s|$)|$)/.exec(
    text
  )
  return experimental ? { kind: 'experimental', features: experimental[1]!.trim() } : null
}
