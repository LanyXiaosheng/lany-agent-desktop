import { MAX_LANYD_MIGRATION_STAGED_CATALOGS } from '../../../shared/lanyd-migration/lanyd-migration-staged-catalog-validation'
import { LANYD_CATALOG_COMMIT_DOMAINS } from './catalog-commit/lanyd-catalog-commit-domains'
import { LANYD_MIGRATION_MANIFEST_VERSION } from '../../../shared/lanyd-migration/lanyd-migration-manifest-validation'
import type {
  LanydMigrationCatalogAbortResult,
  LanydMigrationCatalogReference,
  LanydMigrationCatalogReferenceAbortResult,
  LanydMigrationCatalogState,
  LanydMigrationImportReceipt,
  LanydMigrationManifest
} from '../../../shared/lanyd-migration/lanyd-migration-manifest'
import type {
  LanydMigrationSnapshotChunkRequest,
  LanydMigrationSnapshotChunkResult
} from '../../../shared/lanyd-migration/lanyd-migration-scrollback'
import type {
  LanydMigrationBlobChunkRequest,
  LanydMigrationBlobChunkResult,
  LanydMigrationBlobDescriptor
} from '../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import type { RepoLifecycleOperations } from '../loading-store/project-catalog/repo-lifecycle-operations'
import type { StoreRuntimeState } from '../loading-store/store-runtime-state'

import { scheduleSave } from '../loading-store/profile-writing/write-scheduling'
import type { WriteSchedulingOperations } from '../loading-store/profile-writing/write-scheduling'
import {
  applyPreparedLanydMigrationCatalog,
  assertLanydMigrationReceiptMatchesManifest,
  assertSameLanydMigrationManifest,
  prepareLanydMigrationCatalog,
  type PreparedLanydMigrationCatalog
} from './catalog-commit/lanyd-catalog-records'
import {
  expireLanydMigrationStages,
  findLanydMigrationImportReceipt,
  isLiveLanydMigrationStage,
  recordLanydMigrationCommitWriteGeneration,
  recordLanydMigrationImportReceipt,
  type LanydMigrationCommitGenerationRuntime
} from './catalog-commit/lanyd-catalog-receipt-ledger'
import {
  abortLanydMigrationSnapshots,
  assertLanydMigrationSnapshotsReady,
  commitLanydMigrationSnapshots,
  inspectLanydMigrationSnapshotUploads,
  pruneLanydMigrationSnapshotStaging,
  stageLanydMigrationSnapshotChunk
} from './terminal-history/lanyd-scrollback-snapshot-transfer'
import {
  abortLanydMigrationBlobs,
  assertLanydMigrationBlobSetMatches,
  assertLanydMigrationBlobsReady,
  commitLanydMigrationBlobs,
  inspectLanydMigrationBlobUploads,
  pruneLanydMigrationBlobStaging,
  stageLanydMigrationBlobChunk
} from './blob-transfer/lanyd-migration-blob-staging'
import { withStagedAutomationRunHistory } from './catalog-commit/lanyd-staged-automation-run-history'
import { assertLanydMigrationBlobContentsValid } from './blob-transfer/lanyd-migration-blob-installers'
import {
  abortLanydMigrationCatalogByReference,
  committedMigrations,
  stagedManifests
} from './catalog-commit/lanyd-catalog-reference-abort'

type LanydCatalogImportRuntime = LanydMigrationCommitGenerationRuntime &
  Pick<StoreRuntimeState, 'state' | 'terminalScrollbackSnapshotStorage' | 'lanydMigrationBlobRoot'>

const lanydCatalogImportContext = Symbol('LanydCatalogImportPersistence')
type LanydCatalogImportContext = {
  runtime: LanydCatalogImportRuntime
  repos: RepoLifecycleOperations
  scheduling: WriteSchedulingOperations
}

// Manifests arrive parsed; the RPC boundary verified the digest over the bytes as sent.

export class LanydCatalogImportPersistence {
  readonly [lanydCatalogImportContext]: LanydCatalogImportContext

  constructor(
    runtime: LanydCatalogImportRuntime,
    repos: RepoLifecycleOperations,
    scheduling: WriteSchedulingOperations
  ) {
    this[lanydCatalogImportContext] = { runtime, repos, scheduling }
  }

  stageLanydMigrationCatalog(
    manifest: LanydMigrationManifest,
    options: { now?: () => Date } = {}
  ): LanydMigrationCatalogState {
    const context = this[lanydCatalogImportContext]
    const now = options.now ?? (() => new Date())
    if (expireLanydMigrationStages(context.runtime.state, now().getTime())) {
      scheduleSave(context.scheduling, ['lanydMigrationStagedCatalogs'])
    }
    pruneLanydMigrationSnapshotStaging(
      stagedManifests(context.runtime.state),
      context.runtime.terminalScrollbackSnapshotStorage
    )
    pruneLanydMigrationBlobStaging(
      stagedManifests(context.runtime.state),
      committedMigrations(context.runtime.state),
      context.runtime.lanydMigrationBlobRoot
    )
    const current = migrationCatalogState(context.runtime, manifest)
    if (current.state === 'committed') {
      return current
    }
    prepareLanydMigrationCatalog(manifest, context.runtime.state)
    if (current.state === 'staged') {
      return current
    }
    const staged = context.runtime.state.lanydMigrationStagedCatalogs ?? []
    if (staged.length >= MAX_LANYD_MIGRATION_STAGED_CATALOGS) {
      throw new Error('lanyd_migration_staging_capacity_exceeded')
    }
    const stagedAt = now().toISOString()
    context.runtime.state.lanydMigrationStagedCatalogs = [
      ...staged,
      {
        version: LANYD_MIGRATION_MANIFEST_VERSION,
        manifest: structuredClone(manifest),
        stagedAt
      }
    ]
    scheduleSave(context.scheduling, ['lanydMigrationStagedCatalogs'])
    return stagedCatalogState(manifest, stagedAt, context.runtime)
  }

  stageLanydMigrationSnapshotChunk(
    request: LanydMigrationSnapshotChunkRequest
  ): LanydMigrationSnapshotChunkResult {
    const context = this[lanydCatalogImportContext]
    return stageLanydMigrationSnapshotChunk({
      stagedManifest:
        stagedManifests(context.runtime.state).find(
          (manifest) => manifest.migrationId === request.migrationId
        ) ?? null,
      storage: context.runtime.terminalScrollbackSnapshotStorage,
      request
    })
  }

  stageLanydMigrationBlobChunk(
    request: LanydMigrationBlobChunkRequest
  ): LanydMigrationBlobChunkResult {
    const context = this[lanydCatalogImportContext]
    return stageLanydMigrationBlobChunk({
      stagedManifest:
        stagedManifests(context.runtime.state).find(
          (manifest) => manifest.migrationId === request.migrationId
        ) ?? null,
      root: context.runtime.lanydMigrationBlobRoot,
      request
    })
  }

  /** Omitted expectedBlobs preserves older senders' commit behavior. */
  commitStagedLanydMigrationCatalog(
    manifest: LanydMigrationManifest,
    options: { now?: () => Date; expectedBlobs?: readonly LanydMigrationBlobDescriptor[] } = {}
  ): LanydMigrationCatalogState {
    const context = this[lanydCatalogImportContext]
    const current = migrationCatalogState(context.runtime, manifest)
    if (current.state === 'committed') {
      return current
    }
    if (current.state !== 'staged') {
      throw new Error('lanyd_migration_catalog_not_staged')
    }
    const blobRoot = context.runtime.lanydMigrationBlobRoot
    assertLanydMigrationSnapshotsReady(manifest, context.runtime.terminalScrollbackSnapshotStorage)
    if (options.expectedBlobs) {
      assertLanydMigrationBlobSetMatches(manifest, blobRoot, options.expectedBlobs)
    }
    assertLanydMigrationBlobsReady(manifest, blobRoot)
    assertLanydMigrationBlobContentsValid(manifest, blobRoot)
    const prepared = prepareLanydMigrationCatalog(
      withStagedAutomationRunHistory(manifest, blobRoot),
      context.runtime.state
    )
    commitLanydMigrationSnapshots(manifest, context.runtime.terminalScrollbackSnapshotStorage)
    commitLanydMigrationBlobs(manifest, blobRoot)
    const receipt = commitPreparedCatalog(context, manifest, prepared, options.now)
    const generationBefore = context.runtime.writeGeneration
    scheduleSave(context.scheduling, LANYD_CATALOG_COMMIT_DOMAINS)
    recordLanydMigrationCommitWriteGeneration(context.runtime, manifest, generationBefore)
    return committedCatalogState(receipt)
  }

  abortStagedLanydMigrationCatalog(
    manifest: LanydMigrationManifest
  ): LanydMigrationCatalogAbortResult {
    const context = this[lanydCatalogImportContext]
    const current = migrationCatalogState(context.runtime, manifest)
    if (current.state === 'committed' || current.state === 'absent') {
      return { ...current, aborted: false }
    }
    // Staged rows are dormant and unreferenced outside this stage.
    context.runtime.state.lanydMigrationStagedCatalogs = (
      context.runtime.state.lanydMigrationStagedCatalogs ?? []
    ).filter((entry) => entry.manifest.migrationId !== manifest.migrationId)
    abortLanydMigrationSnapshots(manifest, context.runtime.terminalScrollbackSnapshotStorage)
    abortLanydMigrationBlobs(manifest, context.runtime.lanydMigrationBlobRoot)
    scheduleSave(context.scheduling, ['lanydMigrationStagedCatalogs'])
    return { ...absentCatalogState(manifest), aborted: true }
  }

  /** Use the stored manifest when the source cannot send one. */
  abortStagedLanydMigrationCatalogByReference(
    reference: LanydMigrationCatalogReference
  ): LanydMigrationCatalogReferenceAbortResult {
    return abortLanydMigrationCatalogByReference(
      this[lanydCatalogImportContext].runtime.state,
      reference,
      (manifest) => this.abortStagedLanydMigrationCatalog(manifest)
    )
  }

  getLanydMigrationCatalogState(manifest: LanydMigrationManifest): LanydMigrationCatalogState {
    const context = this[lanydCatalogImportContext]
    return migrationCatalogState(context.runtime, manifest)
  }

  hasStagedLanydMigrationCatalog(now: number = Date.now()): boolean {
    return (this[lanydCatalogImportContext].runtime.state.lanydMigrationStagedCatalogs ?? []).some(
      (entry) => isLiveLanydMigrationStage(entry.stagedAt, now)
    )
  }
}

function commitPreparedCatalog(
  context: LanydCatalogImportContext,
  manifest: LanydMigrationManifest,
  prepared: PreparedLanydMigrationCatalog,
  now?: () => Date
): LanydMigrationImportReceipt {
  applyPreparedLanydMigrationCatalog(prepared, context.runtime.state, context.repos)
  const receipt: LanydMigrationImportReceipt = {
    version: LANYD_MIGRATION_MANIFEST_VERSION,
    migrationId: manifest.migrationId,
    manifestSha256: manifest.manifestSha256,
    source: structuredClone(manifest.source),
    importedAt: (now ?? (() => new Date()))().toISOString(),
    repositoryIds: prepared.repositories.map((repo) => repo.id),
    projectGroupIds: prepared.projectGroups.map((group) => group.id),
    folderWorkspaceIds: prepared.folderWorkspaces.map((workspace) => workspace.id)
  }
  context.runtime.state.lanydMigrationStagedCatalogs = (
    context.runtime.state.lanydMigrationStagedCatalogs ?? []
  ).filter((entry) => entry.manifest.migrationId !== manifest.migrationId)
  recordLanydMigrationImportReceipt(context.runtime.state, receipt)
  return receipt
}

function migrationCatalogState(
  runtime: LanydCatalogImportRuntime,
  manifest: LanydMigrationManifest
): LanydMigrationCatalogState {
  const { state } = runtime
  const receipt = findLanydMigrationImportReceipt(state, manifest)
  if (receipt) {
    assertCommittedReceipt(receipt, manifest)
    return committedCatalogState(receipt)
  }
  const staged = state.lanydMigrationStagedCatalogs?.find(
    (entry) => entry.manifest.migrationId === manifest.migrationId
  )
  if (!staged) {
    return absentCatalogState(manifest)
  }
  assertSameLanydMigrationManifest(staged.manifest, manifest)
  return stagedCatalogState(manifest, staged.stagedAt, runtime)
}

// A committed receipt stays authoritative even after live rows and snapshots change.
function assertCommittedReceipt(
  receipt: LanydMigrationImportReceipt,
  manifest: LanydMigrationManifest
): void {
  if (receipt.manifestSha256 !== manifest.manifestSha256) {
    throw new Error('lanyd_migration_id_reused_with_different_manifest')
  }
  assertLanydMigrationReceiptMatchesManifest(receipt, manifest)
}

function absentCatalogState(manifest: LanydMigrationManifest): LanydMigrationCatalogState {
  return {
    state: 'absent',
    migrationId: manifest.migrationId,
    manifestSha256: manifest.manifestSha256
  }
}

function stagedCatalogState(
  manifest: LanydMigrationManifest,
  stagedAt: string,
  runtime: LanydCatalogImportRuntime
): LanydMigrationCatalogState {
  const snapshotUploads = inspectLanydMigrationSnapshotUploads(
    manifest,
    runtime.terminalScrollbackSnapshotStorage
  )
  // Omit absent uploads to preserve older hosts' response shape.
  const blobUploads = inspectLanydMigrationBlobUploads(manifest, runtime.lanydMigrationBlobRoot)
  return {
    state: 'staged',
    migrationId: manifest.migrationId,
    manifestSha256: manifest.manifestSha256,
    stagedAt,
    ...(snapshotUploads ? { snapshotUploads } : {}),
    ...(blobUploads ? { blobUploads } : {})
  }
}

function committedCatalogState(receipt: LanydMigrationImportReceipt): LanydMigrationCatalogState {
  return {
    state: 'committed',
    migrationId: receipt.migrationId,
    manifestSha256: receipt.manifestSha256,
    receipt: structuredClone(receipt)
  }
}
