import { codexStartupWarning } from '../../messages/notices/codex-startup-warning'
import { NATIVE_CHAT_ONE_LINE_ROW_PX } from '../../viewport/virtualization/native-chat-row-height-estimate'
import { nativeChatBotTimedAnchors } from './native-chat-bot-chat-folds'
import type { NativeChatTranscriptSlotsInput } from './native-chat-transcript-input'
import type {
  NativeChatMessageSlot,
  NativeChatTranscriptSlot
} from './native-chat-transcript-slots'

/** Keep source rows intact for Find. Only combine identical, standalone notices in this transcript. */
export function createMessageSlotAppender(
  input: NativeChatTranscriptSlotsInput,
  slots: NativeChatTranscriptSlot[]
) {
  const firstByText = new Map<string, NativeChatMessageSlot>()
  let timedAnchors: ReadonlySet<string | null> | undefined
  function keep(slot: NativeChatMessageSlot): boolean {
    const { message } = slot
    const block = message.blocks[0]
    if (
      !slot.drawsMessage ||
      message.role !== 'system' ||
      message.blocks.length !== 1 ||
      block?.type !== 'text' ||
      !codexStartupWarning(block) ||
      slot.receipt ||
      slot.status ||
      slot.turnDiff ||
      slot.openedPullRequests ||
      slot.leaving
    ) {
      return true
    }
    slot.estimatedHeight = NATIVE_CHAT_ONE_LINE_ROW_PX * (input.typography?.spacingScale ?? 1)
    if (input.unfoldBotUpdates) {
      return true
    }
    timedAnchors ??= nativeChatBotTimedAnchors(input.messages, input.timedRows)
    if (timedAnchors.has(message.id)) {
      return true
    }
    const key = block.text.trim()
    const first = firstByText.get(key)
    if (!first) {
      firstByText.set(key, slot)
      return true
    }
    first.warningOccurrences = (first.warningOccurrences ?? 1) + 1
    return false
  }
  return (slot: NativeChatMessageSlot): void => {
    if (keep(slot)) {
      slots.push(slot)
    }
  }
}
