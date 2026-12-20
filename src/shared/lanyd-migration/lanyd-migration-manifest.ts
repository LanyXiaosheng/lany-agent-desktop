import type { FolderWorkspace } from '../folder-workspaces/folder-workspace-types'
import type { Automation } from '../automations/automation-definition'
import type { AutomationRun } from '../automations/history/automation-run'
import type { LanydMigrationManifestVersion } from './lanyd-migration-manifest-validation'
import type { ProjectGroup } from '../project/groups/project-group-types'
import type { Repo } from '../repository/repo-types'
import type { SparsePreset } from '../worktree/create-types'
import type { WorkspaceLineage, WorktreeLineage } from '../worktree/lineage-types'
import type { WorktreeMeta } from '../worktree/meta-types'
import type { RetiredNameRegistry } from '../worktree/naming/retired-name-registry'
import type { WorkspaceSessionState } from '../workspace-session/workspace-session-state-types'
import type { LanydMigrationClientStatePayload } from './lanyd-migration-client-state'
import type {
  LanydMigrationSnapshotUploadState,
  LanydMigrationTerminalScrollbackSnapshot
} from './lanyd-migration-scrollback'
import type { LanydMigrationBlobUploadState } from './lanyd-migration-blob-transfer'

import { isRecord } from './lanyd-migration-manifest-fields'

/** The relay-era SSH source: on the wire it never carries `kind` (see lanyd-migration-source-kind). */
export type LanydMigrationSshManifestSource = {
  sshTargetId: string
  sshTargetGeneration: number | null
  targetLabel: string
}

/** Explicit desktop WSL project scope prevents destination path inference; generation orders delta moves. */
export type LanydMigrationLocalWslManifestSource = {
  kind: 'local-wsl'
  distro: string
  /** The distro's registry id, when known: a re-registered distro of the same name is another one. */
  distroGuid?: string
  scopeRepoIds: string[]
  scopeFolderWorkspaceIds: string[]
  generation: number
}

export type LanydMigrationManifestSource =
  | LanydMigrationSshManifestSource
  | LanydMigrationLocalWslManifestSource

export type LanydMigrationCatalogPayload = {
  repositories: Repo[]
  projectGroups: ProjectGroup[]
  folderWorkspaces: FolderWorkspace[]
  dormantState?: LanydMigrationDormantStatePayload
}

export type LanydMigrationDormantWorktreeMeta = {
  sourceKey: string
  worktreeId: string
  meta: WorktreeMeta
}

export type LanydMigrationDormantWorktreeLineage = {
  sourceKey: string
  worktreeId: string
  lineage: WorktreeLineage
}

export type LanydMigrationDormantWorkspaceLineage = {
  sourceKey: string
  childWorkspaceKey: string
  lineage: WorkspaceLineage
}

export type LanydMigrationDormantRetiredNames = {
  repoId: string
  registry: RetiredNameRegistry
}

export type LanydMigrationDormantRetirementNamespace = {
  sourceNamespaceKeys: string[]
  namespaceKey: string
  registry: RetiredNameRegistry
}

export type LanydMigrationAutomationRunHistoryRef = {
  sha256: string
  byteLength: number
}

export type LanydMigrationDormantStatePayload = {
  version: 1
  worktreeMeta: LanydMigrationDormantWorktreeMeta[]
  worktreeLineage: LanydMigrationDormantWorktreeLineage[]
  workspaceLineage: LanydMigrationDormantWorkspaceLineage[]
  sparsePresets: SparsePreset[]
  retiredWorktreeNames: LanydMigrationDormantRetiredNames[]
  retiredWorktreeNamespaces: LanydMigrationDormantRetirementNamespace[]
  workspaceSession?: WorkspaceSessionState
  terminalScrollbackSnapshots?: LanydMigrationTerminalScrollbackSnapshot[]
  automations?: Automation[]
  /** Inline runs, as older desktops send them; never alongside `automationRunHistory`. */
  automationRuns?: AutomationRun[]
  /** Digest of the runs sent as an `automation-run-history` blob, so history never bounds the manifest. */
  automationRunHistory?: LanydMigrationAutomationRunHistoryRef
  /** Client-owned durable intent projected to the destination authority. */
  clientState?: LanydMigrationClientStatePayload
}

export type LanydMigrationManifest = {
  version: LanydMigrationManifestVersion
  migrationId: string
  createdAt: string
  source: LanydMigrationManifestSource
  payload: LanydMigrationCatalogPayload
  /** Destination runtime identity used to re-key desktop routing after commit. */
  destinationEnvironmentId?: string
  manifestSha256: string
}

export type LanydMigrationImportReceipt = {
  version: LanydMigrationManifestVersion
  migrationId: string
  manifestSha256: string
  source: LanydMigrationManifestSource
  importedAt: string
  repositoryIds: string[]
  projectGroupIds: string[]
  folderWorkspaceIds: string[]
}

export type LanydMigrationStagedCatalog = {
  version: LanydMigrationManifestVersion
  manifest: LanydMigrationManifest
  stagedAt: string
}

export type LanydMigrationCatalogState =
  | {
      state: 'absent'
      migrationId: string
      manifestSha256: string
    }
  | {
      state: 'staged'
      migrationId: string
      manifestSha256: string
      stagedAt: string
      snapshotUploads?: LanydMigrationSnapshotUploadState[]
      /** Blobs staged so far; absent from hosts without the blob channel. */
      blobUploads?: LanydMigrationBlobUploadState[]
    }
  | {
      state: 'committed'
      migrationId: string
      manifestSha256: string
      receipt: LanydMigrationImportReceipt
    }

export type LanydMigrationCatalogAbortResult = LanydMigrationCatalogState & {
  aborted: boolean
  durableAbsent?: true
}

export type LanydMigrationCatalogReference = Pick<
  LanydMigrationManifest,
  'migrationId' | 'manifestSha256'
>

/** An abort by reference: no receipt, since an evicted one is rebuilt only from the manifest. */
export type LanydMigrationCatalogReferenceAbortResult = LanydMigrationCatalogReference & {
  state: 'absent' | 'committed'
  aborted: boolean
  durableAbsent?: true
  /** The receipt was flushed before this answer; older hosts never send it. */
  durableCommitted?: true
}

export function lanydMigrationManifestHashInput(
  manifest: Omit<LanydMigrationManifest, 'manifestSha256'>
): string {
  return serializeLanydMigrationValue(manifest)
}

export function serializeLanydMigrationValue(value: unknown): string {
  return JSON.stringify(canonicalizeJsonValue(value))
}

function canonicalizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeJsonValue)
  }
  if (!isRecord(value)) {
    return value
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([key, entry]) => [key, canonicalizeJsonValue(entry)])
  )
}
