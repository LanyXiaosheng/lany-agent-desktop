// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import {
  buildBotFolderDisplayItems,
  createBotFolder,
  deleteBotFolder,
  folderIdForEntry,
  getBotFoldersSnapshot,
  moveEntryToBotFolder,
  renameBotFolder,
  resetBotFoldersForTest,
  toggleBotFolderCollapsed
} from './bot-folders-store'

const ENTRIES = [
  { id: 'local/bot-1', unread: false, working: false },
  { id: 'local/bot-2', unread: true, working: false },
  { id: 'local/group-1', unread: false, working: true }
]

afterEach(() => {
  resetBotFoldersForTest()
})

describe('bot custom folders store', () => {
  it('returns flat entries untouched when no custom folders exist', () => {
    const items = buildBotFolderDisplayItems(ENTRIES, getBotFoldersSnapshot())
    expect(items.map((item) => item.id)).toEqual(['local/bot-1', 'local/bot-2', 'local/group-1'])
  })

  it('groups bots and group chats into folders, collapses with activity signals, and dissolves cleanly', () => {
    const creative = createBotFolder('一人创意中枢', ['local/bot-2', 'local/group-1'])!
    expect(creative.name).toBe('一人创意中枢')
    expect(folderIdForEntry(getBotFoldersSnapshot(), 'local/bot-2')).toBe(creative.id)

    const expanded = buildBotFolderDisplayItems(ENTRIES, getBotFoldersSnapshot(), (e) => ({
      unread: e.unread,
      working: e.working
    }))
    expect(expanded.map((item) => item.id)).toEqual([
      'local/bot-1',
      `folder:${creative.id}`,
      'local/bot-2',
      'local/group-1'
    ])

    toggleBotFolderCollapsed(creative.id)
    const collapsed = buildBotFolderDisplayItems(ENTRIES, getBotFoldersSnapshot(), (e) => ({
      unread: e.unread,
      working: e.working
    }))
    expect(collapsed.map((item) => item.id)).toEqual(['local/bot-1', `folder:${creative.id}`])
    const header = collapsed[1]
    expect(header?.kind).toBe('folder')
    if (header?.kind === 'folder') {
      expect(header.count).toBe(2)
      expect(header.hasUnread).toBe(true)
      expect(header.hasWorking).toBe(true)
    }

    const sales = createBotFolder('咸鱼自动化')!
    moveEntryToBotFolder('local/bot-2', sales.id)
    expect(folderIdForEntry(getBotFoldersSnapshot(), 'local/bot-2')).toBe(sales.id)

    renameBotFolder(sales.id, '咸鱼流水线')
    expect(getBotFoldersSnapshot().find((f) => f.id === sales.id)?.name).toBe('咸鱼流水线')

    moveEntryToBotFolder('local/bot-2', null)
    expect(folderIdForEntry(getBotFoldersSnapshot(), 'local/bot-2')).toBeNull()

    deleteBotFolder(creative.id)
    deleteBotFolder(sales.id)
    expect(getBotFoldersSnapshot()).toHaveLength(0)
  })
})
