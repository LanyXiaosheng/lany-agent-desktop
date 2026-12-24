// A turn's bar heads the block below it. In a bot's chat the row it heads (an update, a reply, a
// work, compaction or error row) sits the small gap under it; elsewhere its work rows, a compaction
// row (which closes the turn and draws its own short rules) and a boxed error notice sit the small
// gap under it. A bar under a one-line timeline row (an agent mail) sits the small gap under that
// row too; anything else keeps the block gap.
import { isNativeChatCompactionBoundary } from '../../../../../../shared/native-chat/native-chat-context-usage'
import {
  type NativeChatRowTypography,
  nativeChatMetricsDrawOnlyWork,
  nativeChatRowContentMetrics
} from '../../viewport/virtualization/native-chat-row-height-estimate'
import {
  nativeChatNoticeBlock,
  nativeChatNoticeLook
} from '../../../../../../shared/native-chat/transcript/notices/native-chat-notice'
import { nativeChatActivityEdges } from '../../../../../../shared/native-chat/transcript/events/native-chat-activity-rows'
import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import type {
  NativeChatMessageSlot,
  NativeChatTranscriptSlot
} from './native-chat-transcript-slots'
import { nativeChatSlotEndsOnBar } from './native-chat-activity-row-joins'

/** How far the bar's joined neighbor is pulled up toward it, as NativeChatWorkingStatus's `-mb-2`
 *  (or `-mt-2` for the row above) draws it: the block gap less the small gap. */
export const NATIVE_CHAT_TURN_BAR_JOIN_PULL_PX = 8

/** A boxed notice card: the error/warning/notice line rows that draw in a border. */
function isBoxedNoticeCard(message: NativeChatMessage): boolean {
  if (message.role !== 'system') {
    return false
  }
  const notice = nativeChatNoticeBlock(message.blocks)
  if (!notice) {
    return false
  }
  const look = nativeChatNoticeLook(notice, message.id)
  return look.kind === 'line' && look.tone !== null
}

/** Whether the slot's first drawn row is a compaction row or, in `turnKey`, a row the bar heads: in
 *  a bot's chat anything the turn draws next, elsewhere an error notice card or a work row. A slot
 *  that opens with its own bar draws that bar above the row, unless `ownBar` asks about the slot
 *  whose bar that is. */
function opensJoined(
  slot: NativeChatTranscriptSlot | undefined,
  ownBar: boolean,
  turnKey: string | undefined,
  typography: NativeChatRowTypography | undefined,
  botChat: boolean
): boolean {
  if (
    slot?.kind !== 'message' ||
    !(ownBar || slot.status === undefined || slot.statusAbove !== true) ||
    !slot.drawsMessage ||
    slot.receipt !== undefined ||
    slot.leaving === 'row'
  ) {
    return false
  }
  if (isNativeChatCompactionBoundary(slot.message)) {
    return true
  }
  // A bot's background update row carries no turn of its own; it draws under the bar that heads its
  // turn's block, so it joins that block even though its turnKey does not match.
  if (slot.turnKey !== turnKey && !(botChat && slot.botUpdateKey !== undefined)) {
    return false
  }
  if (botChat || isBoxedNoticeCard(slot.message)) {
    return true
  }
  return (
    slot.itemNotes === undefined &&
    slot.updates === undefined &&
    nativeChatMetricsDrawOnlyWork(nativeChatRowContentMetrics(slot.message, typography))
  )
}

/** Whether the bar draws under a one-line timeline row, which it joins close (`-mt-2`). */
function barJoinsRowAbove(slot: NativeChatMessageSlot): boolean {
  return (
    slot.statusAbove !== true &&
    slot.drawsMessage &&
    slot.receipt === undefined &&
    slot.workRun === undefined &&
    slot.itemNotes === undefined &&
    slot.updates === undefined &&
    nativeChatActivityEdges(slot.message).bottom
  )
}

/** Whether the row draws its bar's join (`-mb-2`): a bar above its own drawn row always does; a bar
 *  that ends its row does only when no timed row or "New" line is drawn between it and the next row. */
export function nativeChatBarDrawsJoin(
  slot: Pick<NativeChatMessageSlot, 'barJoinsBelow' | 'statusAbove' | 'drawsMessage'>,
  between: { newRowsMarkerBelow: boolean; timedRowsBelow: boolean }
): boolean {
  if (slot.barJoinsBelow !== true) {
    return false
  }
  if (slot.statusAbove === true && slot.drawsMessage) {
    return true
  }
  return !between.newRowsMarkerBelow && !between.timedRowsBelow
}

/** Sets `barJoinsBelow` on each slot whose turn bar is drawn directly above the row it heads: the
 *  bar above its own row, or the bar under a row whose next slot opens on one. A bot's chat heads
 *  whatever the turn draws next; elsewhere a work, compaction or boxed error row. Sets
 *  `barJoinsAbove` when the bar draws under a one-line row. The bar pulls each joined neighbor up
 *  close, so the slot's estimate is shortened by the same amount. */
export function markNativeChatTurnBarJoins(
  slots: readonly NativeChatTranscriptSlot[],
  typography?: NativeChatRowTypography,
  botChat = false
): void {
  const pull = NATIVE_CHAT_TURN_BAR_JOIN_PULL_PX * (typography?.spacingScale ?? 1)
  for (const [index, slot] of slots.entries()) {
    // A fading bar's wrapper clips its overhang, so it keeps its gap.
    if (slot.kind !== 'message' || slot.status === undefined || slot.leaving !== undefined) {
      continue
    }
    if (barJoinsRowAbove(slot)) {
      slot.barJoinsAbove = true
      slot.estimatedHeight -= pull
    }
    // Under its row, the bar is followed by the turn's diff and pull request card when it has them.
    const joins =
      slot.statusAbove === true && slot.drawsMessage
        ? opensJoined(slot, true, slot.turnKey, typography, botChat)
        : nativeChatSlotEndsOnBar(slot) &&
          opensJoined(slots[index + 1], false, slot.turnKey, typography, botChat)
    if (joins) {
      slot.barJoinsBelow = true
      slot.estimatedHeight -= pull
    }
  }
}
