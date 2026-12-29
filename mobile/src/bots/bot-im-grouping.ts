import type { BotGroupTurn } from '../../../src/shared/bots/bot-group'
import type { BotGroupRoomRow } from '../../../src/shared/bots/bot-group-room-order'

/** Consecutive messages from the same sender within 2 minutes merge into one IM run. */
export const BOT_IM_RUN_WINDOW_MS = 120_000

/** Gaps of 5+ minutes draw a centered quiet pause timestamp, replacing per-message timestamps. */
export const BOT_IM_PAUSE_DIVIDER_MS = 5 * 60_000

/** Tight vertical spacing inside a same-sender run vs. relaxed spacing between turns. */
export const BOT_IM_RUN_GAP = 4
export const BOT_IM_TURN_GAP = 14

export type BotGroupPostImMeta = {
  showPauseTime: boolean
  pauseTimestamp: number | null
  compactOwnerTop: boolean
}

export type BotGroupTurnRunMeta = {
  runHead: boolean
  runTail: boolean
}

function rowTimestamp(row: BotGroupRoomRow): number | null {
  return typeof row.createdAt === 'number' && row.createdAt > 0 ? row.createdAt : null
}

/**
 * Computes Alma-style IM pause timestamps and same-sender run compaction across a Bot Group timeline.
 */
export function computeBotGroupTimelineMeta(
  rows: readonly BotGroupRoomRow[]
): readonly BotGroupPostImMeta[] {
  let previousTimestamp: number | null = null
  let previousWasBareOwner = false

  return rows.map((row, index) => {
    const ts = rowTimestamp(row)
    const elapsed =
      ts !== null && previousTimestamp !== null ? Math.abs(ts - previousTimestamp) : null
    const showPauseTime =
      ts !== null &&
      !row.detached &&
      (index === 0 || elapsed === null || elapsed >= BOT_IM_PAUSE_DIVIDER_MS)

    const isOwner = !row.detached && row.author.kind === 'owner'
    const compactOwnerTop =
      !showPauseTime &&
      isOwner &&
      previousWasBareOwner &&
      elapsed !== null &&
      elapsed <= BOT_IM_RUN_WINDOW_MS

    if (ts !== null) {
      previousTimestamp = ts
    }
    previousWasBareOwner = isOwner && row.turns.length === 0 && (row.remoteAsks?.length ?? 0) === 0

    return {
      showPauseTime,
      pauseTimestamp: showPauseTime ? ts : null,
      compactOwnerTop
    }
  })
}

/**
 * Computes IM run boundaries for turns inside a post so consecutive turns from the same bot
 * stack at a tight 4dp gap and place reply chrome cleanly on the run tail.
 */
export function computeBotTurnRunMeta(
  turns: readonly Pick<BotGroupTurn, 'botId'>[]
): readonly BotGroupTurnRunMeta[] {
  return turns.map((turn, index) => {
    const prev = index > 0 ? turns[index - 1] : null
    const next = index < turns.length - 1 ? turns[index + 1] : null
    return {
      runHead: prev === null || prev.botId !== turn.botId,
      runTail: next === null || next.botId !== turn.botId
    }
  })
}
