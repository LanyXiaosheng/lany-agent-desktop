import { describe, expect, it } from 'vitest'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { selectPrimaryAlmaBot } from './use-alma-primary-bot'

function makeBot(key: string, title: string, offline?: true): HomeBotRow {
  return {
    kind: 'bot',
    key,
    placeKey: 'host-1',
    computerKey: 'host-1\nlocal',
    pairedHostId: 'host-1',
    executionHost: 'local',
    hostLabel: 'Mac mini',
    title,
    preview: '',
    age: null,
    unread: false,
    needsYou: 0,
    activityAt: 1,
    ...(offline ? { offline } : {}),
    bot: { id: key, name: title } as never,
    dot: 'active',
    line: null,
    asking: false
  }
}

describe('selectPrimaryAlmaBot', () => {
  it('prefers live personal assistant bot by name', () => {
    const rows: HomeBotRow[] = [
      makeBot('b1', '产品'),
      makeBot('b2', '个人助手'),
      makeBot('b3', '运营')
    ]
    const { primaryBot } = selectPrimaryAlmaBot(rows, null)
    expect(primaryBot?.key).toBe('b2')
  })

  it('respects explicit user selection when present', () => {
    const rows: HomeBotRow[] = [makeBot('b1', '产品'), makeBot('b2', '个人助手')]
    const { primaryBot } = selectPrimaryAlmaBot(rows, 'b1')
    expect(primaryBot?.key).toBe('b1')
  })

  it('falls back to first live bot before offline personal bot', () => {
    const rows: HomeBotRow[] = [makeBot('b1', '个人助手', true), makeBot('b2', '产品')]
    const { primaryBot } = selectPrimaryAlmaBot(rows, null)
    expect(primaryBot?.key).toBe('b2')
  })

  it('returns null when no bot rows exist', () => {
    const { primaryBot, botRows } = selectPrimaryAlmaBot([], null)
    expect(primaryBot).toBeNull()
    expect(botRows).toHaveLength(0)
  })
})
