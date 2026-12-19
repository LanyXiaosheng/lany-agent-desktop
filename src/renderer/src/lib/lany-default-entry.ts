import { useEffect, useRef } from 'react'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { AppState } from '@/store/types'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import {
  isBotWindow,
  isSingleWorkspaceWindow
} from '@/lib/workspace/ownership/window-ownership-client'
import { activateAndRevealWorktree } from '@/lib/workspace/activation/worktree-activation'
import { getWorktreeVisitTimestamp } from '@/lib/workspace/activation/worktree-visit-recency'
import { useLanyPreferences } from '@/lib/lany-preferences'

function latestTabFocus(state: AppState, worktreeId: string): number {
  let latest = 0
  for (const tab of state.unifiedTabsByWorktree[worktreeId] ?? []) {
    if (typeof tab.lastFocusedAt === 'number' && tab.lastFocusedAt > latest) {
      latest = tab.lastFocusedAt
    }
  }
  return latest
}

/**
 * Clean-mode default entry picks the project workspace that still has an open surface
 * (most recently focused tab first), else the most recently visited one.
 */
export function pickLanyDefaultEntryWorktree(state: AppState): string | null {
  const worktrees = Object.values(state.worktreesByRepo)
    .flat()
    .filter((worktree) => !worktree.isArchived)
  if (worktrees.length === 0) {
    return null
  }
  const visitOf = (worktree: (typeof worktrees)[number]): number =>
    getWorktreeVisitTimestamp(state.lastVisitedAtByWorktreeId, worktree) ?? 0
  const withTabs = worktrees
    .filter((worktree) => (state.unifiedTabsByWorktree[worktree.id]?.length ?? 0) > 0)
    .map((worktree) => ({
      id: worktree.id,
      focus: latestTabFocus(state, worktree.id),
      visit: visitOf(worktree)
    }))
    .sort((a, b) => b.focus - a.focus || b.visit - a.visit)
  if (withTabs.length > 0) {
    return withTabs[0].id
  }
  const visited = worktrees
    .map((worktree) => ({ id: worktree.id, visit: visitOf(worktree) }))
    .filter((entry) => entry.visit > 0)
    .sort((a, b) => b.visit - a.visit)
  return visited[0]?.id ?? worktrees[0].id
}

/** Agent-first default entry: launch straight into a workspace chat instead of the Landing page. */
export function useLanyDefaultEntry(): void {
  const { cleanMode } = useLanyPreferences()
  const hydrationSucceeded = useAppStoreKey('hydrationSucceeded')
  const workspaceSessionReady = useAppStoreKey('workspaceSessionReady')
  const hasWorktrees = useAppStoreKey('worktreesByRepo', (byRepo) =>
    Object.values(byRepo).some((list) => list.length > 0)
  )
  const evaluatedRef = useRef(false)

  useEffect(() => {
    if (!cleanMode || !hydrationSucceeded || !workspaceSessionReady || evaluatedRef.current) {
      return
    }
    if (isWebClientLocation() || isSingleWorkspaceWindow() || isBotWindow()) {
      evaluatedRef.current = true
      return
    }
    const state = useAppStore.getState()
    if (
      state.activeView !== 'terminal' ||
      state.activeWorktreeId !== null ||
      state.activePendingCreationId !== null
    ) {
      evaluatedRef.current = true
      return
    }
    if (!hasWorktrees) {
      return
    }
    evaluatedRef.current = true
    const targetId = pickLanyDefaultEntryWorktree(state)
    if (!targetId) {
      return
    }
    activateAndRevealWorktree(targetId, { navigationIntent: 'user-open' })
  }, [cleanMode, hydrationSucceeded, workspaceSessionReady, hasWorktrees])
}
