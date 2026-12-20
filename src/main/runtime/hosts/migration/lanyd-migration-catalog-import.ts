import type {
  LanydMigrationCatalogAbortResult,
  LanydMigrationCatalogReference,
  LanydMigrationCatalogReferenceAbortResult,
  LanydMigrationCatalogState,
  LanydMigrationManifest
} from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import type { LanydMigrationBlobDescriptor } from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import type { Store } from '../../../persistence/loading-store/store'

/** A moved history waits while a shell runs in its worktree: that shell would overwrite it. */
type WorktreeHasLiveShells = (worktreeId: string) => boolean

type LanydMigrationCatalogFlushStore = Partial<Pick<Store, 'flushPendingOrThrowAsync'>>
type LanydMigrationCatalogStageStore = LanydMigrationCatalogFlushStore &
  Partial<Pick<Store, 'stageLanydMigrationCatalog'>>
type LanydMigrationCatalogCommitStore = LanydMigrationCatalogFlushStore &
  Partial<Pick<Store, 'commitStagedLanydMigrationCatalog' | 'installLanydMigrationReceivedBlobs'>>
type LanydMigrationCatalogAbortStore = LanydMigrationCatalogFlushStore &
  Partial<Pick<Store, 'abortStagedLanydMigrationCatalog'>>
type LanydMigrationCatalogAbortByReferenceStore = LanydMigrationCatalogFlushStore &
  Partial<Pick<Store, 'abortStagedLanydMigrationCatalogByReference'>>

export async function stageLanydMigrationCatalogDurably(args: {
  store: LanydMigrationCatalogStageStore
  manifest: LanydMigrationManifest
  signal?: AbortSignal
}): Promise<LanydMigrationCatalogState> {
  // SAFETY: Returned or mutable Store slots retain their original native missing-method failure.
  const result = args.store.stageLanydMigrationCatalog!(args.manifest)
  await flushMigrationState(args.store, args.signal)
  return result
}

export async function commitStagedLanydMigrationCatalogDurably(args: {
  store: LanydMigrationCatalogCommitStore
  manifest: LanydMigrationManifest
  signal?: AbortSignal
  expectedBlobs?: readonly LanydMigrationBlobDescriptor[]
  onDurableCommit: () => void
  worktreeHasLiveShells?: WorktreeHasLiveShells
}): Promise<LanydMigrationCatalogState> {
  // SAFETY: Returned or mutable Store slots retain their original native missing-method failure.
  const result = args.store.commitStagedLanydMigrationCatalog!(
    args.manifest,
    args.expectedBlobs ? { expectedBlobs: args.expectedBlobs } : {}
  )
  await flushMigrationState(args.store, args.signal)
  args.onDurableCommit()
  installReceivedBlobs(args.store, args.manifest, args.worktreeHasLiveShells)
  return result
}

/** After the durable commit, on its retries and state queries; the store load retries too. */
function installReceivedBlobs(
  store: Partial<Pick<Store, 'installLanydMigrationReceivedBlobs'>>,
  manifest: LanydMigrationManifest,
  worktreeHasLiveShells: WorktreeHasLiveShells | undefined
): void {
  try {
    store.installLanydMigrationReceivedBlobs?.(manifest, { worktreeHasLiveShells })
  } catch (error) {
    // The catalog is committed; a failed install keeps its blob for the next retry.
    console.error('[lanyd-migration] installing received blobs failed:', error)
  }
}

export async function abortStagedLanydMigrationCatalogDurably(args: {
  store: LanydMigrationCatalogAbortStore
  manifest: LanydMigrationManifest
  signal?: AbortSignal
}): Promise<LanydMigrationCatalogAbortResult> {
  // SAFETY: Returned or mutable Store slots retain their original native missing-method failure.
  const result = args.store.abortStagedLanydMigrationCatalog!(args.manifest)
  // An already-absent retry may follow an in-memory abort whose flush failed.
  if (result.state === 'absent') {
    await flushMigrationState(args.store, args.signal)
    return { ...result, durableAbsent: true }
  }
  return result
}

export async function abortStagedLanydMigrationCatalogByReferenceDurably(args: {
  store: LanydMigrationCatalogAbortByReferenceStore
  reference: LanydMigrationCatalogReference
  signal?: AbortSignal
}): Promise<LanydMigrationCatalogReferenceAbortResult> {
  // SAFETY: Returned or mutable Store slots retain their original native missing-method failure.
  const result = args.store.abortStagedLanydMigrationCatalogByReference!(args.reference)
  await flushMigrationState(args.store, args.signal)
  // Either answer is flushed first, so a source that cannot re-send the manifest may act on it.
  return result.state === 'absent'
    ? { ...result, durableAbsent: true }
    : { ...result, durableCommitted: true }
}

export function getLanydMigrationCatalogState(args: {
  store: Partial<
    Pick<Store, 'getLanydMigrationCatalogState' | 'installLanydMigrationReceivedBlobs'>
  >
  manifest: LanydMigrationManifest
  worktreeHasLiveShells?: WorktreeHasLiveShells
}): LanydMigrationCatalogState {
  // SAFETY: Returned or mutable Store slots retain their original native missing-method failure.
  const result = args.store.getLanydMigrationCatalogState!(args.manifest)
  if (result.state === 'committed') {
    installReceivedBlobs(args.store, args.manifest, args.worktreeHasLiveShells)
  }
  return result
}

function flushMigrationState(
  store: LanydMigrationCatalogFlushStore,
  signal?: AbortSignal
): Promise<void> {
  // SAFETY: Returned or mutable Store slots retain their original native missing-method failure.
  return store.flushPendingOrThrowAsync!({
    signal,
    drainToStableGeneration: false
  })
}
