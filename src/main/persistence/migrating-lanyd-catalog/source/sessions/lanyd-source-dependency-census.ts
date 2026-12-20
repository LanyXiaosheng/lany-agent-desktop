import type { LanydMigrationManifest } from '../../../../../shared/lanyd-migration/lanyd-migration-manifest'
import {
  LANYD_MIGRATION_DEPENDENCY_KINDS,
  type LanydMigrationDependencyKind
} from '../../../../../shared/lanyd-migration/lanyd-migration-preflight'
import type { PersistedState } from '../../../../../shared/lany-profiles/persisted-state-types'
import type { TerminalScrollbackSnapshotStorage } from '../../../../pty/scrollback/terminal-scrollback-snapshots'
import {
  inspectLanydMigrationSourceSessions,
  type LanydMigrationSourceSessionInspection
} from './lanyd-source-session-dependencies'
import {
  collectLanydMigrationSourceDormantState,
  lanydMigrationLeavesBehind
} from '../dormancy/lanyd-source-dormant-state'
import {
  createLanydMigrationSourceScope,
  lanydMigrationOwnerMatchesScope,
  lanydMigrationPartitionScope,
  type LanydMigrationSourceScope
} from '../catalog/lanyd-source-scope'
import { paneBelongsToTabs } from '../../../../../shared/workspace-session/workspace-session-pane-ownership'

export type LanydMigrationSourceDependencyCensus = {
  totalCount: number
  counts: Record<LanydMigrationDependencyKind, number>
  /** Blocker names and remedies where available. */
  names?: Partial<Record<LanydMigrationDependencyKind, string[]>>
}

export function collectLanydMigrationUntransferredDependencyCensus(
  state: PersistedState,
  manifest: LanydMigrationManifest,
  storage?: TerminalScrollbackSnapshotStorage
): LanydMigrationSourceDependencyCensus {
  const scope = createLanydMigrationSourceScope({
    source: manifest.source,
    catalog: manifest.payload,
    repos: state.repos
  })
  const sessions = inspectLanydMigrationSourceSessions(state, {
    hostId: scope.hostId,
    ownerMatches: (ownerKey, partitionHostId) =>
      lanydMigrationOwnerMatchesScope(
        ownerKey,
        lanydMigrationPartitionScope(scope, partitionHostId)
      )
  })
  const dormant = collectLanydMigrationSourceDormantState(
    state,
    manifest.source,
    manifest.payload,
    storage,
    manifest.destinationEnvironmentId
  )
  const counts: Record<LanydMigrationDependencyKind, number> = {
    ...dormant.blockedCounts,
    'terminal-lease': state.sshRemotePtyLeases.filter(
      (lease) => lease.targetId === scope.targetId && lease.state !== 'terminated'
    ).length,
    // Retained recoveries can stay behind; the terminal gate still requires exit.
    'terminal-recovery': lanydMigrationLeavesBehind(state, scope.targetId)
      ? 0
      : countTerminalRecoveryState(state, scope, sessions)
  }
  return {
    counts,
    totalCount: LANYD_MIGRATION_DEPENDENCY_KINDS.reduce((total, kind) => total + counts[kind], 0),
    names: {
      ...(dormant.blockedSessionItems.length > 0
        ? { 'workspace-session': dormant.blockedSessionItems }
        : {}),
      ...(dormant.runningAutomationItems.length > 0
        ? { 'automation-run': dormant.runningAutomationItems }
        : {})
    }
  }
}

// The terminal gate proves recovery leases exited; hook aliases add no independent terminal ownership.
function countTerminalRecoveryState(
  state: PersistedState,
  scope: LanydMigrationSourceScope,
  sessions: LanydMigrationSourceSessionInspection
): number {
  return state.migrationUnsupportedPtyEntries.filter(
    (entry) =>
      lanydMigrationOwnerMatchesScope(entry.worktreeId, scope) ||
      (entry.tabId ? sessions.tabIds.has(entry.tabId) : false) ||
      sessions.ptyIds.has(entry.ptyId) ||
      (entry.paneKey ? paneBelongsToTabs(entry.paneKey, sessions.tabIds) : false)
  ).length
}
