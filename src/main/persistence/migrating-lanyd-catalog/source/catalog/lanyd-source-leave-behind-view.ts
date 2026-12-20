// Offer "Move anyway" only when a consent-free preview shows it clears the blockers.
import type { StoreRuntimeState } from '../../../loading-store/store-runtime-state'
import { collectLanydMigrationUntransferredDependencyCensus } from '../sessions/lanyd-source-dependency-census'
import { collectLanydMigrationSourceDormantState } from '../dormancy/lanyd-source-dormant-state'
import type { LanydMigrationDeltaView } from './lanyd-source-delta-view'

export function createLanydMigrationLeaveBehindView(
  runtime: Pick<StoreRuntimeState, 'state' | 'terminalScrollbackSnapshotStorage'>,
  targetId: string
): LanydMigrationDeltaView {
  // Read-only collectors make a shallow copy sufficient.
  const state = {
    ...runtime.state,
    sshTargets: runtime.state.sshTargets.map((target) =>
      target.id === targetId
        ? { ...target, managedServerLeaveBehind: { confirmedAt: new Date(0).toISOString() } }
        : target
    )
  }
  const storage = runtime.terminalScrollbackSnapshotStorage
  return {
    getRepos: () => state.repos,
    getFolderWorkspaces: () => state.folderWorkspaces,
    getProjectGroups: () => state.projectGroups,
    collectLanydMigrationSourceDormantState: (source, catalog, destinationEnvironmentId) =>
      collectLanydMigrationSourceDormantState(
        state,
        source,
        catalog,
        storage,
        destinationEnvironmentId
      ).payload,
    inspectLanydMigrationUntransferredDependencies: (manifest) =>
      collectLanydMigrationUntransferredDependencyCensus(state, manifest, storage)
  }
}
