import { agentStatusGroup, type AgentListRow } from '../../agents/agent-list-rows'
import { agentListPreview } from '../../agents/agent-list-row-text'
import type { MobileHomeData } from '../use-mobile-home-data'
import type { AlmaBotRow } from './use-alma-primary-bot'

export type RecentThreadItem =
  | {
      kind: 'agent'
      key: string
      title: string
      subtitle: string
      at: number
      needsYou: boolean
      working: boolean
      failed: boolean
      row: AgentListRow
    }
  | {
      kind: 'bot'
      key: string
      title: string
      subtitle: string
      at: number
      needsYou: boolean
      needsYouCount: number
      row: AlmaBotRow
    }

export function cleanPreviewText(text: string | null | undefined): string {
  if (!text) {
    return ''
  }
  return text
    .replace(/\*\*|__|~~|`/g, '')
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function formatRelativeTimeZh(atMs: number, nowMs: number): string {
  if (!atMs || atMs <= 0) {
    return ''
  }
  const diffMin = Math.max(0, Math.round((nowMs - atMs) / 60_000))
  if (diffMin < 1) {
    return '刚刚'
  }
  if (diffMin < 60) {
    return `${diffMin}分钟`
  }
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) {
    return `${diffHr}小时`
  }
  const diffDay = Math.round(diffHr / 24)
  if (diffDay === 1) {
    return '昨天'
  }
  if (diffDay === 2) {
    return '前天'
  }
  return `${diffDay}天`
}

export function buildRecentThreadLists(
  data: MobileHomeData,
  itemsWaitingLabel: (count: number) => string
): { attentionItems: RecentThreadItem[]; recentItems: RecentThreadItem[] } {
  const items: RecentThreadItem[] = []
  for (const row of data.activeAgents) {
    const group = agentStatusGroup(row.dotState)
    const subtitle =
      cleanPreviewText(agentListPreview(row.entry.agent, group, row.title)) ||
      row.entry.workspaceName ||
      row.entry.repo
    items.push({
      kind: 'agent',
      key: `agent:${row.key}`,
      title: row.title,
      subtitle,
      at: row.timeAt,
      needsYou: group === 'needs-you',
      working: group === 'working',
      failed: group === 'failed',
      row
    })
  }
  for (const row of data.bots.rows) {
    if (row.kind !== 'bot') {
      continue
    }
    const needsYouCount = row.needsYou
    const subtitle =
      needsYouCount > 0
        ? itemsWaitingLabel(needsYouCount)
        : cleanPreviewText(row.preview) || row.hostLabel
    items.push({
      kind: 'bot',
      key: `bot:${row.key}`,
      title: row.title,
      subtitle,
      at: row.activityAt ?? 0,
      needsYou: needsYouCount > 0,
      needsYouCount,
      row
    })
  }
  items.sort((a, b) => b.at - a.at)
  return {
    attentionItems: items.filter((item) => item.needsYou),
    recentItems: items.filter((item) => !item.needsYou).slice(0, 12)
  }
}
