import type { BotSidebarFolder } from '../../../../src/shared/bots/bot-sidebar-view'
import type { HomeBotRow, HomeBots } from '../bots/home-bot-rows'

export type SyncedBotFolderBucket<T extends HomeBotRow = HomeBotRow> = {
  folder: BotSidebarFolder
  rows: T[]
  needsYou: number
}

export type PartitionedBotFolders<T extends HomeBotRow = HomeBotRow> = {
  ungrouped: T[]
  folders: SyncedBotFolderBucket<T>[]
}

/** Extracts raw entity id whether desktop stored `local/<id>`, `<hostId>/<id>`, or bare `<id>`. */
function normalizeEntryId(entryId: string): string {
  const slash = entryId.indexOf('/')
  return slash === -1 ? entryId : entryId.slice(slash + 1)
}

function rowEntityId(row: HomeBotRow): string | null {
  if (row.kind === 'bot') {
    return row.bot.id
  }
  if (row.kind === 'group') {
    return row.group.id
  }
  return null
}

/** Collects desktop-defined bot folders across live paired computers, deduplicated by folder id. */
export function collectHomeBotFolders(bots: Pick<HomeBots, 'computers'>): BotSidebarFolder[] {
  const seen = new Set<string>()
  const folders: BotSidebarFolder[] = []
  for (const computer of bots.computers) {
    if (computer.answer.kind !== 'bots' || !computer.answer.view.folders?.length) {
      continue
    }
    for (const folder of computer.answer.view.folders) {
      if (seen.has(folder.id)) {
        continue
      }
      seen.add(folder.id)
      folders.push(folder)
    }
  }
  return folders
}

/** Splits rows into ungrouped top-level entries plus desktop-synced folder buckets in saved order. */
export function partitionRowsByBotFolders<T extends HomeBotRow>(
  rows: readonly T[],
  folders: readonly BotSidebarFolder[]
): PartitionedBotFolders<T> {
  if (folders.length === 0) {
    return { ungrouped: [...rows], folders: [] }
  }
  const byId = new Map<string, T>()
  for (const row of rows) {
    const id = rowEntityId(row)
    if (id && !byId.has(id)) {
      byId.set(id, row)
    }
  }
  const assigned = new Set<string>()
  const buckets: SyncedBotFolderBucket<T>[] = []
  for (const folder of folders) {
    const members: T[] = []
    let needsYou = 0
    for (const rawId of folder.entryIds) {
      const entityId = normalizeEntryId(rawId)
      if (assigned.has(entityId)) {
        continue
      }
      const matched = byId.get(entityId)
      if (matched) {
        assigned.add(entityId)
        members.push(matched)
        needsYou += matched.needsYou
      }
    }
    if (members.length > 0) {
      buckets.push({ folder, rows: members, needsYou })
    }
  }
  const ungrouped = rows.filter((row) => {
    const id = rowEntityId(row)
    return !id || !assigned.has(id)
  })
  return { ungrouped, folders: buckets }
}
