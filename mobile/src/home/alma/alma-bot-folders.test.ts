import { describe, expect, it } from 'vitest'
import { normalizeBotSidebarView } from '../../../../src/shared/bots/bot-sidebar-view'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { partitionRowsByBotFolders } from './alma-bot-folders'

function fakeBotRow(id: string, title: string, needsYou = 0): HomeBotRow {
  return {
    kind: 'bot',
    key: `host:${id}`,
    title,
    needsYou,
    activityAt: 100,
    pairedHostId: 'host-1',
    computerKey: 'host-1\nlocal',
    executionHost: 'local',
    hostLabel: 'Mac mini',
    bot: { id, name: title }
  } as unknown as HomeBotRow
}

describe('alma-bot-folders', () => {
  it('normalizes synced folders on BotSidebarView without affecting empty defaults', () => {
    const empty = normalizeBotSidebarView({ sortBy: 'manual' })
    expect(empty.folders).toBeUndefined()

    const withFolders = normalizeBotSidebarView({
      sortBy: 'smart',
      folders: [
        { id: 'f1', name: ' 产品开发组 ', collapsed: true, entryIds: ['local/b1', 'local/b1'] },
        { id: 'f2', name: '   ', collapsed: false, entryIds: ['local/b2'] }
      ]
    })
    expect(withFolders.folders).toEqual([
      { id: 'f1', name: '产品开发组', collapsed: true, entryIds: ['local/b1'] }
    ])
  })

  it('partitions rows into ungrouped + desktop folder buckets matching host-prefixed ids', () => {
    const rows = [
      fakeBotRow('b1', 'skydive', 1),
      fakeBotRow('b2', '个人助手', 0),
      fakeBotRow('b3', '运营2', 2)
    ]
    const result = partitionRowsByBotFolders(rows, [
      { id: 'f1', name: '产品开发组', collapsed: false, entryIds: ['local/b1', 'b3'] },
      { id: 'f2', name: '空分组', collapsed: false, entryIds: ['local/missing'] }
    ])
    expect(result.ungrouped.map((r) => r.title)).toEqual(['个人助手'])
    expect(result.folders).toHaveLength(1)
    expect(result.folders[0]?.folder.name).toBe('产品开发组')
    expect(result.folders[0]?.rows.map((r) => r.title)).toEqual(['skydive', '运营2'])
    expect(result.folders[0]?.needsYou).toBe(3)
  })
})
