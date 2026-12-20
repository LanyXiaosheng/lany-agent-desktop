// Export copies of relay-hosted SSH state without mutating source rows.
import {
  LANYD_MIGRATION_SCROLLBACK_CHUNK_BYTES,
  type LanydMigrationTerminalScrollbackSnapshot
} from '../../../../../shared/lanyd-migration/lanyd-migration-scrollback'
import type {
  LanydMigrationCatalogPayload,
  LanydMigrationDormantStatePayload,
  LanydMigrationManifest,
  LanydMigrationManifestSource
} from '../../../../../shared/lanyd-migration/lanyd-migration-manifest'
import { assertLanydMigrationManifestDigest } from '../../../../lanyd/migration/lanyd-migration-manifest-digest'
import type { StoreRuntimeState } from '../../../loading-store/store-runtime-state'
import {
  collectLanydMigrationUntransferredDependencyCensus,
  type LanydMigrationSourceDependencyCensus
} from '../sessions/lanyd-source-dependency-census'
import {
  collectLanydMigrationSourceDormantState,
  type LanydMigrationSourceDormantInspection
} from '../dormancy/lanyd-source-dormant-state'
import { readLanydMigrationSourceScrollbackChunk } from '../scrollback/lanyd-source-scrollback-state'
import {
  createLanydMigrationDeltaView,
  type LanydMigrationDeltaView
} from './lanyd-source-delta-view'
import { syncLanydMigrationScrollbackRetention } from '../scrollback/lanyd-source-scrollback-retention'
import { createLanydMigrationLeaveBehindView } from './lanyd-source-leave-behind-view'
import {
  collectLanydMigrationSourceDrafts,
  type LanydMigrationSourceDrafts
} from '../worktrees/lanyd-source-draft-rename'

type LanydSourceExportRuntime = Pick<
  StoreRuntimeState,
  'state' | 'terminalScrollbackSnapshotStorage' | 'retainedScrollbackRefsByMigrationId'
>

const lanydSourceExportContext = Symbol('LanydSourceExportPersistence')

export class LanydSourceExportPersistence {
  readonly [lanydSourceExportContext]: LanydSourceExportRuntime

  constructor(runtime: LanydSourceExportRuntime) {
    this[lanydSourceExportContext] = runtime
  }

  collectLanydMigrationSourceDormantState(
    source: LanydMigrationManifestSource,
    catalog: LanydMigrationCatalogPayload,
    destinationEnvironmentId?: string
  ): LanydMigrationDormantStatePayload {
    const runtime = this[lanydSourceExportContext]
    return collectLanydMigrationSourceDormantState(
      runtime.state,
      source,
      catalog,
      runtime.terminalScrollbackSnapshotStorage,
      destinationEnvironmentId
    ).payload
  }

  /** The export plus what it could not carry, for a move that must refuse rather than drop rows. */
  inspectLanydMigrationSourceDormantState(
    source: LanydMigrationManifestSource,
    catalog: LanydMigrationCatalogPayload,
    destinationEnvironmentId?: string,
    daemonHistoryLeaf?: (tabId: string, leafId: string) => boolean
  ): LanydMigrationSourceDormantInspection {
    const runtime = this[lanydSourceExportContext]
    return collectLanydMigrationSourceDormantState(
      runtime.state,
      source,
      catalog,
      runtime.terminalScrollbackSnapshotStorage,
      destinationEnvironmentId,
      daemonHistoryLeaf
    )
  }

  collectLanydMigrationSourceDrafts(manifest: LanydMigrationManifest): LanydMigrationSourceDrafts {
    return collectLanydMigrationSourceDrafts(this[lanydSourceExportContext].state, manifest)
  }

  createLanydMigrationDeltaView(moved: LanydMigrationManifest): LanydMigrationDeltaView {
    return createLanydMigrationDeltaView(this[lanydSourceExportContext], moved)
  }

  /** Preview "Move anyway" without recording consent. */
  createLanydMigrationLeaveBehindView(targetId: string): LanydMigrationDeltaView {
    return createLanydMigrationLeaveBehindView(this[lanydSourceExportContext], targetId)
  }

  inspectLanydMigrationUntransferredDependencies(
    manifest: LanydMigrationManifest
  ): LanydMigrationSourceDependencyCensus {
    const runtime = this[lanydSourceExportContext]
    return collectLanydMigrationUntransferredDependencyCensus(
      runtime.state,
      manifest,
      runtime.terminalScrollbackSnapshotStorage
    )
  }

  /** Retain unfinished migrations' snapshots even if their tabs close. */
  syncLanydMigrationScrollbackRetention(pending: readonly LanydMigrationManifest[]): void {
    syncLanydMigrationScrollbackRetention(this[lanydSourceExportContext], pending)
  }

  /** Verify snapshot bytes against the signed manifest so changed buffers cannot be transferred. */
  readLanydMigrationSourceSnapshotChunk(
    manifest: LanydMigrationManifest,
    ref: string,
    offset: number
  ): { bytesBase64: string; totalBytes: number; eof: boolean } {
    assertLanydMigrationManifestDigest(manifest)
    const descriptor: LanydMigrationTerminalScrollbackSnapshot | undefined =
      manifest.payload.dormantState?.terminalScrollbackSnapshots?.find((entry) => entry.ref === ref)
    if (!descriptor) {
      throw new Error('lanyd_migration_source_snapshot_unknown')
    }
    const runtime = this[lanydSourceExportContext]
    return readLanydMigrationSourceScrollbackChunk({
      state: runtime.state,
      descriptor,
      retained: [...runtime.retainedScrollbackRefsByMigrationId.values()].some((refs) =>
        refs.has(ref)
      ),
      offset,
      length: LANYD_MIGRATION_SCROLLBACK_CHUNK_BYTES,
      storage: runtime.terminalScrollbackSnapshotStorage
    })
  }
}
