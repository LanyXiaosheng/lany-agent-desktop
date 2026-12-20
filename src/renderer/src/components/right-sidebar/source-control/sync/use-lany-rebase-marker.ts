import { useEffect } from 'react'
import type { GitUpstreamStatus } from '../../../../../../shared/git/status/git-status-types'
import type { SourceControlWorktreeOperationState } from '../panel/use-worktree-operation-state'
import type { LanyRebaseMarker } from '../panel/worktree-operation-store'
import { lanyRebaseMarkerIsRetired, lanyRebaseMarkerMatches } from './lany-rebase-marker'

/** After Lany Agent's own rebase, hide Pull/Sync/FF/Push while the branch still diverges from the same tip. */
export function useLanyRebaseMarker({
  branchName,
  operationStore,
  lanyRebase,
  remoteStatus
}: {
  branchName: string
  operationStore: SourceControlWorktreeOperationState['operationStore']
  lanyRebase: LanyRebaseMarker | null
  remoteStatus: GitUpstreamStatus | undefined
}): boolean {
  const applies =
    lanyRebase !== null && lanyRebaseMarkerMatches(lanyRebase, branchName, remoteStatus)
  const retired =
    lanyRebase !== null && lanyRebaseMarkerIsRetired(lanyRebase, branchName, remoteStatus)
  // Readings right after the rebase are still pre-rebase ones; only a seen match arms mismatch retirement.
  const promote = applies && lanyRebase?.state === 'done'
  const matchedBehind = remoteStatus?.behind
  useEffect(() => {
    const current = operationStore.getState().lanyRebase
    if (retired) {
      operationStore.setState({ lanyRebase: null })
    } else if (promote && current) {
      operationStore.setState({
        lanyRebase: { ...current, state: 'active', behind: matchedBehind }
      })
    }
  }, [matchedBehind, operationStore, promote, retired])
  return applies && !retired
}
