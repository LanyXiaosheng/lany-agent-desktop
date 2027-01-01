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

export type WorktreeBranchGroup = {
  key: string
  worktreeId: string
  branchName: string
  rows: AgentListRow[]
  latestAt: number
  needsYouCount: number
  workingCount: number
  failedCount: number
}

export type RepoProjectGroup = {
  key: string
  repoName: string
  branches: WorktreeBranchGroup[]
  totalThreads: number
  latestAt: number
  needsYouCount: number
  workingCount: number
  failedCount: number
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

/**
 * True when an agent row belongs to a Bot's Home / routine chat rather than a code project workspace.
 * Bots belong exclusively in the "智能体" tab so "工作区" stays pure code/project repositories.
 */
export function isBotAgentRow(row: AgentListRow): boolean {
  if (row.entry.bot !== undefined) {
    return true
  }
  return row.entry.repo.trim().toLowerCase() === 'bots'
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

/**
 * Aggregates project workspace agent rows by repository (1 Repo = 1 collapsible card),
 * nesting worktree branches inside each repo so 20+ projects stay scannable on mobile.
 */
export function groupAgentRowsByRepo(rows: readonly AgentListRow[]): RepoProjectGroup[] {
  const repoMap = new Map<
    string,
    {
      key: string
      repoName: string
      branchMap: Map<string, WorktreeBranchGroup>
      totalThreads: number
      latestAt: number
      needsYouCount: number
      workingCount: number
      failedCount: number
    }
  >()

  for (const row of rows) {
    const repoName = row.entry.repo.trim() || row.entry.workspaceName.trim() || 'Workspace'
    const repoKey = repoName.toLowerCase()
    const group = agentStatusGroup(row.dotState)
    const isNeed = group === 'needs-you' ? 1 : 0
    const isWork = group === 'working' ? 1 : 0
    const isFail = group === 'failed' ? 1 : 0

    let repoEntry = repoMap.get(repoKey)
    if (!repoEntry) {
      repoEntry = {
        key: repoKey,
        repoName,
        branchMap: new Map(),
        totalThreads: 0,
        latestAt: row.timeAt,
        needsYouCount: 0,
        workingCount: 0,
        failedCount: 0
      }
      repoMap.set(repoKey, repoEntry)
    }

    repoEntry.totalThreads += 1
    repoEntry.needsYouCount += isNeed
    repoEntry.workingCount += isWork
    repoEntry.failedCount += isFail
    if (row.timeAt > repoEntry.latestAt) {
      repoEntry.latestAt = row.timeAt
    }

    const branchKey = `${row.hostId}:${row.entry.worktreeId}`
    const branchName = row.entry.workspaceName.trim() || row.entry.branch.trim() || repoName
    const existingBranch = repoEntry.branchMap.get(branchKey)
    if (existingBranch) {
      existingBranch.rows.push(row)
      existingBranch.needsYouCount += isNeed
      existingBranch.workingCount += isWork
      existingBranch.failedCount += isFail
      if (row.timeAt > existingBranch.latestAt) {
        existingBranch.latestAt = row.timeAt
      }
    } else {
      repoEntry.branchMap.set(branchKey, {
        key: branchKey,
        worktreeId: row.entry.worktreeId,
        branchName,
        rows: [row],
        latestAt: row.timeAt,
        needsYouCount: isNeed,
        workingCount: isWork,
        failedCount: isFail
      })
    }
  }

  return [...repoMap.values()]
    .map((entry) => ({
      key: entry.key,
      repoName: entry.repoName,
      totalThreads: entry.totalThreads,
      latestAt: entry.latestAt,
      needsYouCount: entry.needsYouCount,
      workingCount: entry.workingCount,
      failedCount: entry.failedCount,
      branches: [...entry.branchMap.values()]
        .map((branch) => ({
          ...branch,
          rows: [...branch.rows].sort((a, b) => b.timeAt - a.timeAt)
        }))
        .sort(
          (a, b) =>
            b.needsYouCount - a.needsYouCount ||
            b.workingCount - a.workingCount ||
            b.latestAt - a.latestAt
        )
    }))
    .sort(
      (a, b) =>
        b.needsYouCount - a.needsYouCount ||
        b.workingCount - a.workingCount ||
        b.latestAt - a.latestAt
    )
}

/** By default, only the 2 most active / recent repositories stay expanded; the rest collapse to single rows. */
export function defaultExpandedRepoKeys(
  groups: readonly RepoProjectGroup[],
  maxExpanded = 2
): Set<string> {
  return new Set(groups.slice(0, maxExpanded).map((group) => group.key))
}
