import { describe, expect, it } from 'vitest'
import type { AgentListRow } from '../../agents/agent-list-rows'
import {
  defaultExpandedRepoKeys,
  groupAgentRowsByRepo,
  isBotAgentRow
} from './alma-workspace-groups'

function makeRow(overrides: {
  key: string
  repo: string
  workspaceName: string
  worktreeId?: string
  timeAt?: number
  dotState?: AgentListRow['dotState']
  bot?: { id: string; name: string; avatar: string | null }
}): AgentListRow {
  return {
    key: overrides.key,
    hostId: 'host-1',
    title: `Thread ${overrides.key}`,
    forked: false,
    dotState: overrides.dotState ?? 'done',
    timeAt: overrides.timeAt ?? 1000,
    stale: false,
    offline: false,
    clearable: false,
    depth: 0,
    workers: [],
    entry: {
      worktreeId: overrides.worktreeId ?? `wt-${overrides.workspaceName}`,
      workspaceName: overrides.workspaceName,
      repo: overrides.repo,
      branch: overrides.workspaceName,
      agent: {
        paneKey: overrides.key,
        agentType: 'claude',
        title: `Thread ${overrides.key}`,
        status: 'done',
        lastActivityAt: overrides.timeAt ?? 1000
      } as unknown as AgentListRow['entry']['agent'],
      ...(overrides.bot ? { bot: overrides.bot } : {})
    }
  }
}

describe('alma-workspace-groups', () => {
  it('filters out Bots by both entry.bot and repo === Bots', () => {
    const botByMeta = makeRow({
      key: '1',
      repo: 'custom-repo',
      workspaceName: 'skydive',
      bot: { id: 'b1', name: 'skydive', avatar: null }
    })
    const botByRepo = makeRow({
      key: '2',
      repo: 'Bots',
      workspaceName: '审稿人'
    })
    const codeRepo = makeRow({
      key: '3',
      repo: 'lany-multi-agent-desktop',
      workspaceName: 'feature-theme'
    })

    expect(isBotAgentRow(botByMeta)).toBe(true)
    expect(isBotAgentRow(botByRepo)).toBe(true)
    expect(isBotAgentRow(codeRepo)).toBe(false)
  })

  it('aggregates multiple worktrees under a single repository and expands only top 2 by default', () => {
    const rows = [
      makeRow({
        key: 'a1',
        repo: 'lany-multi-agent-desktop',
        workspaceName: 'feature-theme',
        timeAt: 5000
      }),
      makeRow({
        key: 'a2',
        repo: 'lany-multi-agent-desktop',
        workspaceName: 'mobile-alma-ui',
        timeAt: 4000,
        dotState: 'working'
      }),
      makeRow({
        key: 'b1',
        repo: 'lany-personal-lab',
        workspaceName: 'docs-map',
        timeAt: 3000
      }),
      makeRow({
        key: 'c1',
        repo: 'skydive-refs',
        workspaceName: 'main',
        timeAt: 2000
      })
    ]

    const groups = groupAgentRowsByRepo(rows)
    expect(groups.map((g) => g.repoName)).toEqual([
      'lany-multi-agent-desktop',
      'lany-personal-lab',
      'skydive-refs'
    ])
    expect(groups[0]?.branches).toHaveLength(2)
    expect(groups[0]?.totalThreads).toBe(2)

    const expanded = defaultExpandedRepoKeys(groups, 2)
    expect(expanded.has('lany-multi-agent-desktop')).toBe(true)
    expect(expanded.has('lany-personal-lab')).toBe(true)
    expect(expanded.has('skydive-refs')).toBe(false)
  })
})
