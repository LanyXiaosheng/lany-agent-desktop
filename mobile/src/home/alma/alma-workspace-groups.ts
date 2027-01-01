import { agentStatusGroup, type AgentListRow } from '../../agents/agent-list-rows'

export type TimeBucketId = 'today' | 'week' | 'earlier'

export type WorkspaceGroup = {
  key: string
  workspaceName: string
  repoName: string
  rows: AgentListRow[]
  latestAt: number
  needsYouCount: number
  workingCount: number
}

export function startOfTodayMs(nowMs: number): number {
  const d = new Date(nowMs)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function isActionableAgentRow(row: AgentListRow): boolean {
  const group = agentStatusGroup(row.dotState)
  return group === 'needs-you' || group === 'failed' || group === 'working'
}

export function groupAgentRowsByWorkspace(rows: readonly AgentListRow[]): WorkspaceGroup[] {
  const map = new Map<string, WorkspaceGroup>()
  for (const row of rows) {
    const key = `${row.hostId}:${row.entry.worktreeId}`
    const group = agentStatusGroup(row.dotState)
    const isNeed = group === 'needs-you' ? 1 : 0
    const isWork = group === 'working' ? 1 : 0
    const existing = map.get(key)
    if (existing) {
      existing.rows.push(row)
      existing.needsYouCount += isNeed
      existing.workingCount += isWork
      if (row.timeAt > existing.latestAt) {
        existing.latestAt = row.timeAt
      }
    } else {
      map.set(key, {
        key,
        workspaceName: row.entry.workspaceName || row.entry.repo,
        repoName: row.entry.repo || '',
        rows: [row],
        latestAt: row.timeAt,
        needsYouCount: isNeed,
        workingCount: isWork
      })
    }
  }
  return [...map.values()].sort(
    (a, b) =>
      b.needsYouCount - a.needsYouCount ||
      b.workingCount - a.workingCount ||
      b.latestAt - a.latestAt
  )
}
