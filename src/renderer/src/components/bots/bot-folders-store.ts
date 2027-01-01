import { useSyncExternalStore } from 'react'
import type { BotSidebarFolder } from '../../../../shared/bots/bot-sidebar-view'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'

export type { BotSidebarFolder }

export type BotFolderDialogRequest = {
  /** Optional Bot or Group entry id to place into the newly created folder automatically. */
  initialEntryId?: string
}

const STORAGE_KEY = 'lany.bots.folders.v1'

const folderListeners = new Set<() => void>()
const dialogListeners = new Set<() => void>()

function readFoldersFromStorage(): BotSidebarFolder[] {
  try {
    if (typeof window === 'undefined') {
      return []
    }
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return []
    }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.flatMap((item): BotSidebarFolder[] => {
      if (
        typeof item !== 'object' ||
        item === null ||
        typeof (item as { id?: unknown }).id !== 'string' ||
        typeof (item as { name?: unknown }).name !== 'string'
      ) {
        return []
      }
      const record = item as {
        id: string
        name: string
        collapsed?: unknown
        entryIds?: unknown
      }
      const name = record.name.trim()
      if (!name) {
        return []
      }
      const entryIds = Array.isArray(record.entryIds)
        ? [...new Set(record.entryIds.filter((id): id is string => typeof id === 'string'))]
        : []
      return [{ id: record.id, name, collapsed: record.collapsed === true, entryIds }]
    })
  } catch {
    return []
  }
}

let cachedFolders: readonly BotSidebarFolder[] = readFoldersFromStorage()
let dialogRequest: BotFolderDialogRequest | null = null

function persistFolders(next: readonly BotSidebarFolder[]): void {
  cachedFolders = next
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    }
  } catch {
    // Ignore storage quota or sandbox errors in tests.
  }
  for (const listener of folderListeners) {
    listener()
  }
}

function setDialogRequest(next: BotFolderDialogRequest | null): void {
  dialogRequest = next
  for (const listener of dialogListeners) {
    listener()
  }
}

function subscribeFolders(listener: () => void): () => void {
  folderListeners.add(listener)
  return () => {
    folderListeners.delete(listener)
  }
}

function subscribeDialog(listener: () => void): () => void {
  dialogListeners.add(listener)
  return () => {
    dialogListeners.delete(listener)
  }
}

export function getBotFoldersSnapshot(): readonly BotSidebarFolder[] {
  return cachedFolders
}

export function useBotFolders(): readonly BotSidebarFolder[] {
  return useSyncExternalStore(subscribeFolders, getBotFoldersSnapshot, getBotFoldersSnapshot)
}

export function useBotFolderDialogRequest(): BotFolderDialogRequest | null {
  return useSyncExternalStore(
    subscribeDialog,
    () => dialogRequest,
    () => null
  )
}

export function openCreateBotFolderDialog(initialEntryId?: string): void {
  setDialogRequest({ initialEntryId })
}

export function closeCreateBotFolderDialog(): void {
  setDialogRequest(null)
}

function makeFolderId(): string {
  return createNonSecureContextUuid()
}

export function createBotFolder(
  rawName: string,
  initialEntryIds: readonly string[] = []
): BotSidebarFolder | null {
  const name = rawName.trim()
  if (!name) {
    return null
  }
  const uniqueIds = [...new Set(initialEntryIds.filter(Boolean))]
  const taken = new Set(uniqueIds)
  const cleanedExisting =
    taken.size > 0
      ? cachedFolders.map((folder) => ({
          ...folder,
          entryIds: folder.entryIds.filter((id) => !taken.has(id))
        }))
      : [...cachedFolders]
  const created: BotSidebarFolder = {
    id: makeFolderId(),
    name,
    collapsed: false,
    entryIds: uniqueIds
  }
  persistFolders([...cleanedExisting, created])
  return created
}

export function renameBotFolder(folderId: string, rawName: string): void {
  const name = rawName.trim()
  if (!name) {
    return
  }
  persistFolders(
    cachedFolders.map((folder) => (folder.id === folderId ? { ...folder, name } : folder))
  )
}

export function deleteBotFolder(folderId: string): void {
  persistFolders(cachedFolders.filter((folder) => folder.id !== folderId))
}

export function toggleBotFolderCollapsed(folderId: string): void {
  persistFolders(
    cachedFolders.map((folder) =>
      folder.id === folderId ? { ...folder, collapsed: !folder.collapsed } : folder
    )
  )
}

export function moveEntryToBotFolder(entryId: string, targetFolderId: string | null): void {
  const next = cachedFolders.map((folder) => {
    const without = folder.entryIds.filter((id) => id !== entryId)
    if (folder.id === targetFolderId) {
      return { ...folder, collapsed: false, entryIds: [...without, entryId] }
    }
    return without.length === folder.entryIds.length ? folder : { ...folder, entryIds: without }
  })
  persistFolders(next)
}

export function folderIdForEntry(
  folders: readonly BotSidebarFolder[],
  entryId: string
): string | null {
  return folders.find((folder) => folder.entryIds.includes(entryId))?.id ?? null
}

/** Test helper to clear persisted folders between unit test cases. */
export function resetBotFoldersForTest(): void {
  persistFolders([])
  setDialogRequest(null)
}

export type BotFolderHeaderItem = {
  id: string
  kind: 'folder'
  folder: BotSidebarFolder
  count: number
  hasUnread: boolean
  hasWorking: boolean
}

export type BotFolderDisplayItem<Entry extends { id: string }> =
  | { id: string; kind: 'entry'; entry: Entry; entryIndex: number; folderId: string | null }
  | BotFolderHeaderItem

export function buildBotFolderDisplayItems<Entry extends { id: string }>(
  entries: readonly Entry[],
  folders: readonly BotSidebarFolder[],
  activityOf?: (entry: Entry) => { unread: boolean; working: boolean }
): BotFolderDisplayItem<Entry>[] {
  if (folders.length === 0) {
    return entries.map((entry, entryIndex) => ({
      id: entry.id,
      kind: 'entry',
      entry,
      entryIndex,
      folderId: null
    }))
  }
  const indexById = new Map<string, number>()
  const entryById = new Map<string, Entry>()
  entries.forEach((entry, index) => {
    indexById.set(entry.id, index)
    entryById.set(entry.id, entry)
  })
  const assigned = new Set<string>()
  const folderBuckets = folders.map((folder) => {
    const members: { entry: Entry; entryIndex: number }[] = []
    for (const id of folder.entryIds) {
      const entry = entryById.get(id)
      const entryIndex = indexById.get(id)
      if (entry !== undefined && entryIndex !== undefined && !assigned.has(id)) {
        assigned.add(id)
        members.push({ entry, entryIndex })
      }
    }
    let hasUnread = false
    let hasWorking = false
    if (activityOf) {
      for (const { entry } of members) {
        const state = activityOf(entry)
        if (state.unread) {
          hasUnread = true
        }
        if (state.working) {
          hasWorking = true
        }
      }
    }
    return { folder, members, hasUnread, hasWorking }
  })

  const result: BotFolderDisplayItem<Entry>[] = []
  entries.forEach((entry, entryIndex) => {
    if (!assigned.has(entry.id)) {
      result.push({ id: entry.id, kind: 'entry', entry, entryIndex, folderId: null })
    }
  })

  for (const bucket of folderBuckets) {
    result.push({
      id: `folder:${bucket.folder.id}`,
      kind: 'folder',
      folder: bucket.folder,
      count: bucket.members.length,
      hasUnread: bucket.hasUnread,
      hasWorking: bucket.hasWorking
    })
    if (!bucket.folder.collapsed) {
      for (const { entry, entryIndex } of bucket.members) {
        result.push({
          id: entry.id,
          kind: 'entry',
          entry,
          entryIndex,
          folderId: bucket.folder.id
        })
      }
    }
  }
  return result
}
