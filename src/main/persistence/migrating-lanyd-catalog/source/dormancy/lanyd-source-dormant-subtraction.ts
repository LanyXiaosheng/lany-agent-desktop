import type { LanydMigrationManifest } from '../../../../../shared/lanyd-migration/lanyd-migration-manifest'
import type { PersistedState } from '../../../../../shared/lany-profiles/persisted-state-types'
import { subtractLanydSourceWorktreeMetadata } from '../worktrees/lanyd-source-worktree-metadata'
import { subtractLanydMigrationSourceAutomationState } from '../automations/lanyd-source-automation-subtraction'
import { subtractLanydMigrationSourceWorkspaceSession } from '../sessions/lanyd-source-workspace-session-subtraction'
import { subtractLanydMigrationClientState } from '../clients/lanyd-source-client-subtraction'

/** Mutate a delta-view copy only. */
export function subtractLanydMigrationSourceDormantState(
  state: PersistedState,
  manifest: LanydMigrationManifest
): void {
  // Include state a downgraded build added even when the manifest had none.
  subtractLanydSourceWorktreeMetadata(state, manifest)
  subtractLanydMigrationSourceAutomationState(state, manifest)
  const dormant = manifest.payload.dormantState
  if (!dormant) {
    return
  }
  dormant.worktreeLineage.forEach((entry) => delete state.worktreeLineageById[entry.sourceKey])
  dormant.workspaceLineage.forEach(
    (entry) => delete state.workspaceLineageByChildKey[entry.sourceKey]
  )
  for (const preset of dormant.sparsePresets) {
    const remaining = (state.sparsePresetsByRepo[preset.repoId] ?? []).filter(
      (entry) => entry.id !== preset.id
    )
    if (remaining.length > 0) {
      state.sparsePresetsByRepo[preset.repoId] = remaining
    } else {
      delete state.sparsePresetsByRepo[preset.repoId]
    }
  }
  for (const entry of dormant.retiredWorktreeNames) {
    delete state.retiredWorktreeNamesByRepo?.[entry.repoId]
  }
  subtractLanydMigrationSourceWorkspaceSession(state, manifest)
  subtractLanydMigrationClientState(state, manifest)
  // Retain snapshot files: the prior durable profile and rollback evidence can still reference them.
}
