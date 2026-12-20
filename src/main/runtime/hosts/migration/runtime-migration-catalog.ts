import type {
  LanydMigrationCatalogAbortResult,
  LanydMigrationCatalogReference,
  LanydMigrationCatalogReferenceAbortResult,
  LanydMigrationCatalogState,
  LanydMigrationManifest
} from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import type {
  LanydMigrationSnapshotChunkRequest,
  LanydMigrationSnapshotChunkResult
} from '../../../../shared/lanyd-migration/lanyd-migration-scrollback'
import type {
  LanydMigrationBlobChunkRequest,
  LanydMigrationBlobChunkResult,
  LanydMigrationBlobDescriptor
} from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import {
  abortStagedLanydMigrationCatalogByReferenceDurably,
  abortStagedLanydMigrationCatalogDurably,
  commitStagedLanydMigrationCatalogDurably,
  getLanydMigrationCatalogState,
  stageLanydMigrationCatalogDurably
} from './lanyd-migration-catalog-import'
import { LanyRuntimeWithTerminalTurnStops } from '../../terminal/stop/terminal-turn-stop-request'
import type { RuntimeStore } from '../../construction/runtime-store-contract'

type MigrationStoreKey =
  | 'stageLanydMigrationCatalog'
  | 'commitStagedLanydMigrationCatalog'
  | 'stageLanydMigrationSnapshotChunk'
  | 'stageLanydMigrationBlobChunk'
  | 'abortStagedLanydMigrationCatalog'
  | 'abortStagedLanydMigrationCatalogByReference'
  | 'getLanydMigrationCatalogState'
  | 'flushPendingOrThrowAsync'

export abstract class LanyRuntimeWithMigrationCatalog extends LanyRuntimeWithTerminalTurnStops {
  async stageLanydMigrationCatalog(
    manifest: LanydMigrationManifest,
    options: { signal?: AbortSignal } = {}
  ): Promise<LanydMigrationCatalogState> {
    return stageLanydMigrationCatalogDurably({
      store: this.requireMigrationStore('stageLanydMigrationCatalog', 'flushPendingOrThrowAsync'),
      manifest,
      signal: options.signal
    })
  }

  async commitStagedLanydMigrationCatalog(
    manifest: LanydMigrationManifest,
    options: {
      signal?: AbortSignal
      expectedBlobs?: readonly LanydMigrationBlobDescriptor[]
    } = {}
  ): Promise<LanydMigrationCatalogState> {
    return commitStagedLanydMigrationCatalogDurably({
      store: this.requireMigrationStore(
        'commitStagedLanydMigrationCatalog',
        'flushPendingOrThrowAsync'
      ),
      manifest,
      signal: options.signal,
      expectedBlobs: options.expectedBlobs,
      worktreeHasLiveShells: this.migrationWorktreeHasLiveShells,
      onDurableCommit: () => {
        this.invalidateResolvedWorktreeCache()
        this.notifyReposChanged()
      }
    })
  }

  stageLanydMigrationSnapshotChunk(
    request: LanydMigrationSnapshotChunkRequest
  ): LanydMigrationSnapshotChunkResult {
    // SAFETY: The virtual Store may differ from the checked Store; preserve its native failure.
    return this.requireMigrationStore('stageLanydMigrationSnapshotChunk')
      .stageLanydMigrationSnapshotChunk!(request)
  }

  stageLanydMigrationBlobChunk(
    request: LanydMigrationBlobChunkRequest
  ): LanydMigrationBlobChunkResult {
    // SAFETY: The virtual Store may differ from the checked Store; preserve its native failure.
    return this.requireMigrationStore('stageLanydMigrationBlobChunk').stageLanydMigrationBlobChunk!(
      request
    )
  }

  async abortStagedLanydMigrationCatalog(
    manifest: LanydMigrationManifest,
    options: { signal?: AbortSignal } = {}
  ): Promise<LanydMigrationCatalogAbortResult> {
    return abortStagedLanydMigrationCatalogDurably({
      store: this.requireMigrationStore(
        'abortStagedLanydMigrationCatalog',
        'flushPendingOrThrowAsync'
      ),
      manifest,
      signal: options.signal
    })
  }

  async abortStagedLanydMigrationCatalogByReference(
    reference: LanydMigrationCatalogReference,
    options: { signal?: AbortSignal } = {}
  ): Promise<LanydMigrationCatalogReferenceAbortResult> {
    return abortStagedLanydMigrationCatalogByReferenceDurably({
      store: this.requireMigrationStore(
        'abortStagedLanydMigrationCatalogByReference',
        'flushPendingOrThrowAsync'
      ),
      reference,
      signal: options.signal
    })
  }

  getLanydMigrationCatalogState(manifest: LanydMigrationManifest): LanydMigrationCatalogState {
    return getLanydMigrationCatalogState({
      store: this.requireMigrationStore('getLanydMigrationCatalogState'),
      manifest,
      worktreeHasLiveShells: this.migrationWorktreeHasLiveShells
    })
  }

  /** Install deferred migrated history after host-shell discovery; unanswered inventory retries on the next catalog query. */
  async installPendingLanydMigrationShellHistory(): Promise<void> {
    const store = this.store
    // Every daemon start calls this; no pending blobs must cost no inventory.
    if (
      !store?.installPendingLanydMigrationReceivedBlobs ||
      !store.hasPendingLanydMigrationShellHistory?.()
    ) {
      return
    }
    // Inventory first to find restart-surviving shells; real worktrees preserve their restored orchestration receipts.
    if (
      this.ptyController?.listProcesses &&
      !(await this.refreshPtyWorktreeRecordsWithControllerInventory([
        ...(await this.getResolvedWorktreeMap()).values()
      ]))
    ) {
      console.warn('[lanyd-migration] shell history waits: the terminal inventory did not answer')
      return
    }
    store.installPendingLanydMigrationReceivedBlobs({
      worktreeHasLiveShells: this.migrationWorktreeHasLiveShells
    })
  }

  override onPtyExit(
    ...args: Parameters<LanyRuntimeWithTerminalTurnStops['onPtyExit']>
  ): ReturnType<LanyRuntimeWithTerminalTurnStops['onPtyExit']> {
    const worktreeId = this.ptysById.get(args[0])?.worktreeId
    const result = super.onPtyExit(...args)
    if (worktreeId) {
      try {
        this.store?.installDeferredLanydMigrationShellHistory?.(worktreeId, {
          worktreeHasLiveShells: this.migrationWorktreeHasLiveShells
        })
      } catch (error) {
        console.error('[lanyd-migration] installing deferred shell history failed:', error)
      }
    }
    return result
  }

  // Migrated history belongs here; same-id SSH twins never write it.
  private readonly migrationWorktreeHasLiveShells = (worktreeId: string): boolean =>
    this.getLivePtyIdsForWorktree(worktreeId, 'every', undefined, { resolvedConnectionId: null })
      .size > 0

  // Check the captured Store, not a potentially different virtual return.
  private requireMigrationStore(...methods: MigrationStoreKey[]): RuntimeStore {
    const store = this.store
    if (!store || methods.some((method) => typeof store[method] !== 'function')) {
      throw new Error('runtime_unavailable')
    }
    return this.requireStore()
  }
}
