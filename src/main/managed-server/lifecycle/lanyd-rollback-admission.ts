import type { LanydTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { LanydRollbackResult } from '../install/lanyd-remote-rollback'

export function rollbackLiveChatRefusal(
  census: LanydTerminalCensus
): Extract<LanydRollbackResult, { outcome: 'refused' }> | null {
  return (census.chatSessions ?? 0) > 0
    ? {
        outcome: 'refused',
        code: 'lanyd_rollback_chats_running',
        reason: 'Close the chats running on this server before rolling it back.'
      }
    : null
}

export function rollbackRecountRefusal(
  census: LanydTerminalCensus,
  requireOwnedFence: boolean
): LanydRollbackResult | null {
  const chats = rollbackLiveChatRefusal(census)
  if (chats) {
    return chats
  }
  if (requireOwnedFence && (!census.admissionClosedUntil || census.chatSessions !== 0)) {
    return {
      outcome: 'refused',
      code: 'lanyd_rollback_census_unavailable',
      reason:
        'Lany Agent could not fence new launches and verify that the server has no running chats. Retry when the host answers.'
    }
  }
  const live = census.liveSessions
  if (live === 0) {
    return null
  }
  return {
    outcome: 'refused',
    code: live === null ? 'lanyd_rollback_census_unavailable' : 'lanyd_rollback_terminals_running',
    reason:
      live === null
        ? 'The server could not count its terminals and kept chats. Retry when it answers.'
        : 'A terminal or kept chat became active before the server could stop. Close it and retry.'
  }
}

export const ROLLBACK_STALE_COUNT: LanydRollbackResult = {
  outcome: 'refused',
  code: 'lanyd_rollback_census_unavailable',
  reason: 'The terminal count went stale before the server could be stopped. Retry the rollback.'
}
