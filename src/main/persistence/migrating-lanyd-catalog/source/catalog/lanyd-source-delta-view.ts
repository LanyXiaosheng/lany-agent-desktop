// Export only additions from older builds by subtracting prior migrations from a profile copy.
import type {
  LanydMigrationCatalogPayload,
  LanydMigrationDormantStatePayload,
  LanydMigrationManifest,
  LanydMigrationManifestSource
} from '../../../../../shared/lanyd-migration/lanyd-migration-manifest'
import type { FolderWorkspace } from '../../../../../shared/folder-workspaces/folder-workspace-types'
import type { ProjectGroup } from '../../../../../shared/project/groups/project-group-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { StoreRuntimeState } from '../../../loading-store/store-runtime-state'
import { subtractLanydSourceCatalogState } from './lanyd-source-catalog-subtraction'
import {
  collectLanydMigrationUntransferredDependencyCensus,
  type LanydMigrationSourceDependencyCensus
} from '../sessions/lanyd-source-dependency-census'
import { subtractLanydMigrationSourceDormantState } from '../dormancy/lanyd-source-dormant-subtraction'
import { collectLanydMigrationSourceDormantState } from '../dormancy/lanyd-source-dormant-state'
import { subtractLanydMigrationScopeWorkspaceSession } from '../sessions/lanyd-source-workspace-session-subtraction'

export type LanydMigrationDeltaView = {
  getRepos: () => Repo[]
  getFolderWorkspaces: () => FolderWorkspace[]
  getProjectGroups: () => ProjectGroup[]
  collectLanydMigrationSourceDormantState: (
    source: LanydMigrationManifestSource,
    catalog: LanydMigrationCatalogPayload,
    destinationEnvironmentId?: string
  ) => LanydMigrationDormantStatePayload
  inspectLanydMigrationUntransferredDependencies: (
    manifest: LanydMigrationManifest
  ) => LanydMigrationSourceDependencyCensus
}

/** moved includes today's edits to previously migrated rows. */
export function createLanydMigrationDeltaView(
  runtime: Pick<StoreRuntimeState, 'state' | 'terminalScrollbackSnapshotStorage'>,
  moved: LanydMigrationManifest
): LanydMigrationDeltaView {
  const state = structuredClone(runtime.state)
  subtractLanydSourceCatalogState(state, moved)
  subtractLanydMigrationSourceDormantState(state, moved)
  // The server owns the moved projects' tabs now, even ones the older build left unmovable.
  subtractLanydMigrationScopeWorkspaceSession(state, moved)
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
