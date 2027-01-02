import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import { nativeChatBotCardsOf } from '../../../../../../src/shared/native-chat/bot-cards/native-chat-bot-card-kind'
import {
  nativeChatNoticeBlock,
  nativeChatNoticeLook
} from '../../../../../../src/shared/native-chat/transcript/notices/native-chat-notice'
import { readWholeAgentSessionFailureFact } from '../../../../../../src/shared/agent-session/failures/agent-session-failure'
import { summarizeChatNotice } from './mobile-native-chat-notice-summary'

const foldedNoticeCounts = new WeakMap<NativeChatMessage, number>()

export function getFoldedNoticeRepeatCount(message: NativeChatMessage): number {
  return foldedNoticeCounts.get(message) ?? 1
}

function foldableNoticeSignature(message: NativeChatMessage): string | null {
  if (message.role !== 'system' || message.blocks.length === 0) {
    return null
  }
  const notice = nativeChatNoticeBlock(message.blocks)
  if (
    !notice ||
    notice.automationResult ||
    notice.lanyStop ||
    nativeChatBotCardsOf(notice).length > 0
  ) {
    return null
  }
  const look = nativeChatNoticeLook(notice, message.id)
  if (look.kind !== 'line' || (look.tone !== 'error' && look.tone !== 'warning')) {
    return null
  }
  const failure = readWholeAgentSessionFailureFact(notice.failure)
  if (failure?.kind === 'usageLimitReached' || failure?.kind === 'notSignedIn') {
    return null
  }
  const summary = summarizeChatNotice(notice.text, look.tone)
  if (!summary.headline) {
    return null
  }
  return `${look.tone}:${summary.headline}`
}

/**
 * Collapses consecutive identical system warning/error notices into one compact capsule
 * with a repeat count (`×N`), keeping the first message id stable for FlatList rendering.
 * Returns the original array reference untouched when no consecutive duplicates exist.
 */
export function foldConsecutiveChatNotices(
  rows: readonly NativeChatMessage[]
): NativeChatMessage[] {
  if (rows.length < 2) {
    return rows as NativeChatMessage[]
  }
  let hasFold = false
  let prevSig: string | null = null
  for (let i = 0; i < rows.length; i += 1) {
    const sig = foldableNoticeSignature(rows[i]!)
    if (sig !== null && sig === prevSig) {
      hasFold = true
      break
    }
    prevSig = sig
  }
  if (!hasFold) {
    return rows as NativeChatMessage[]
  }

  const out: NativeChatMessage[] = []
  let i = 0
  while (i < rows.length) {
    const first = rows[i]!
    const sig = foldableNoticeSignature(first)
    if (sig === null) {
      out.push(first)
      i += 1
      continue
    }
    let j = i + 1
    while (j < rows.length && foldableNoticeSignature(rows[j]!) === sig) {
      j += 1
    }
    const count = j - i
    if (count === 1) {
      out.push(first)
    } else {
      const latest = rows[j - 1]!
      const merged: NativeChatMessage = {
        ...latest,
        id: first.id
      }
      foldedNoticeCounts.set(merged, count)
      out.push(merged)
    }
    i = j
  }
  return out
}
