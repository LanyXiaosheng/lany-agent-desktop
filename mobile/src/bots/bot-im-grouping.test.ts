import { describe, expect, it } from 'vitest'
import type { BotGroupRoomRow } from '../../../src/shared/bots/bot-group-room-order'
import {
  BOT_IM_PAUSE_DIVIDER_MS,
  computeBotGroupTimelineMeta,
  computeBotTurnRunMeta
} from './bot-im-grouping'

function makeRow(
  id: string,
  createdAt: number,
  options: { turns?: number; owner?: boolean; detached?: true } = {}
): BotGroupRoomRow {
  const turns = Array.from({ length: options.turns ?? 0 }, (_, index) => ({
    operationId: `${id}:t${index}`,
    botId: `bot-${index}`
  }))
  return {
    id,
    groupId: 'g1',
    createdAt,
    text: 'hello',
    author: options.owner === false ? { kind: 'bot', botId: 'b1' } : { kind: 'owner' },
    turns,
    ...(options.detached ? { detached: true } : {})
  } as unknown as BotGroupRoomRow
}

describe('computeBotGroupTimelineMeta', () => {
  it('shows pause time on first post and after >= 5 minute gap', () => {
    const base = 1_700_000_000_000
    const rows = [
      makeRow('m1', base, { turns: 1 }),
      makeRow('m2', base + 60_000, { turns: 1 }),
      makeRow('m3', base + 60_000 + BOT_IM_PAUSE_DIVIDER_MS, { turns: 1 })
    ]
    const meta = computeBotGroupTimelineMeta(rows)
    expect(meta[0]?.showPauseTime).toBe(true)
    expect(meta[1]?.showPauseTime).toBe(false)
    expect(meta[2]?.showPauseTime).toBe(true)
    expect(meta[2]?.pauseTimestamp).toBe(base + 60_000 + BOT_IM_PAUSE_DIVIDER_MS)
  })

  it('compacts consecutive bare owner messages within 2 minutes', () => {
    const base = 1_700_000_000_000
    const rows = [makeRow('m1', base, { turns: 0 }), makeRow('m2', base + 30_000, { turns: 0 })]
    const meta = computeBotGroupTimelineMeta(rows)
    expect(meta[0]?.compactOwnerTop).toBe(false)
    expect(meta[1]?.compactOwnerTop).toBe(true)
  })
})

describe('computeBotTurnRunMeta', () => {
  it('merges consecutive turns from the same bot into one visual run', () => {
    const meta = computeBotTurnRunMeta([{ botId: 'a' }, { botId: 'a' }, { botId: 'b' }])
    expect(meta).toEqual([
      { runHead: true, runTail: false },
      { runHead: false, runTail: true },
      { runHead: true, runTail: true }
    ])
  })
})
