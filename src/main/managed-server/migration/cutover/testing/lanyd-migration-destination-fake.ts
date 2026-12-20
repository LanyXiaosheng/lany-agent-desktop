import { vi, type Mock } from 'vitest'
import type {
  LanydMigrationCatalogState,
  LanydMigrationManifest
} from '../../../../../shared/lanyd-migration/lanyd-migration-manifest'
import { parseLanydMigrationManifest } from '../../../../../shared/lanyd-migration/lanyd-migration-manifest-validation'
import { advertisedLanydMigrationDestinationCapabilities } from '../../../../lanyd/migration/lanyd-migration-destination-capabilities'
import { assertLanydMigrationManifestDigest } from '../../../../lanyd/migration/lanyd-migration-manifest-digest'
import type { Store } from '../../../../persistence/loading-store/store'
import type { LanydMigrationDestinationCatalog } from '../lanyd-migration-cutover-coordinator'

type Catalog = LanydMigrationDestinationCatalog

export type FakeLanydMigrationDestination = { commits: number } & {
  [Method in keyof Catalog]: Mock<Catalog[Method]>
}

/** Model idempotent stage and receipt-keyed commit with separate catalog state for each migration, including later deltas. */
export function fakeLanydMigrationDestination(): FakeLanydMigrationDestination {
  const states = new Map<string, 'absent' | 'staged' | 'committed'>()
  const stateOf = (manifest: Pick<LanydMigrationManifest, 'migrationId'>) =>
    states.get(manifest.migrationId) ?? 'absent'
  const view = (manifest: LanydMigrationManifest): LanydMigrationCatalogState => {
    const state = stateOf(manifest)
    const base = { migrationId: manifest.migrationId, manifestSha256: manifest.manifestSha256 }
    if (state === 'committed') {
      return {
        ...base,
        state,
        receipt: {
          version: 1,
          migrationId: manifest.migrationId,
          manifestSha256: manifest.manifestSha256,
          source: manifest.source,
          importedAt: '2026-10-01T00:00:00.000Z',
          repositoryIds: [],
          projectGroupIds: [],
          folderWorkspaceIds: []
        }
      }
    }
    return state === 'staged'
      ? { ...base, state, stagedAt: '2026-10-01T00:00:00.000Z', snapshotUploads: [] }
      : { ...base, state }
  }
  const destination: FakeLanydMigrationDestination = {
    commits: 0,
    readState: vi.fn<Catalog['readState']>(async (manifest: LanydMigrationManifest) =>
      view(manifest)
    ),
    stage: vi.fn<Catalog['stage']>(async (manifest: LanydMigrationManifest) => {
      if (stateOf(manifest) === 'absent') {
        states.set(manifest.migrationId, 'staged')
      }
      return view(manifest)
    }),
    commit: vi.fn<Catalog['commit']>(async (manifest: LanydMigrationManifest) => {
      if (stateOf(manifest) === 'staged') {
        states.set(manifest.migrationId, 'committed')
        destination.commits += 1
      }
      return view(manifest)
    }),
    abort: vi.fn<Catalog['abort']>(async (manifest: LanydMigrationManifest) => {
      const aborted = stateOf(manifest) === 'staged'
      if (aborted) {
        states.set(manifest.migrationId, 'absent')
      }
      return { ...view(manifest), aborted, ...(aborted ? {} : { durableAbsent: true as const }) }
    }),
    abortByReference: vi.fn<Catalog['abortByReference']>(async (manifest) => {
      const identity = {
        migrationId: manifest.migrationId,
        manifestSha256: manifest.manifestSha256
      }
      if (stateOf(manifest) === 'committed') {
        return { ...identity, state: 'committed', aborted: false }
      }
      const aborted = stateOf(manifest) === 'staged'
      states.delete(manifest.migrationId)
      return { ...identity, state: 'absent', aborted, durableAbsent: true }
    }),
    stageChunk: vi.fn<Catalog['stageChunk']>(),
    readCapabilities: vi.fn<Catalog['readCapabilities']>(async () => []),
    stageBlobChunk: vi.fn<Catalog['stageBlobChunk']>()
  }
  return destination
}

/** A host server's real import, behind manifests sent as the RPC handler receives them. */
export function storeBackedLanydMigrationDestination(server: Store): Catalog {
  const sent = (manifest: LanydMigrationManifest): LanydMigrationManifest => {
    const raw = JSON.parse(JSON.stringify(manifest))
    assertLanydMigrationManifestDigest(raw)
    return parseLanydMigrationManifest(raw)
  }
  return {
    readState: async (manifest) => server.getLanydMigrationCatalogState(sent(manifest)),
    stage: async (manifest) => server.stageLanydMigrationCatalog(sent(manifest)),
    commit: async (manifest) => server.commitStagedLanydMigrationCatalog(sent(manifest)),
    abort: async (manifest) => {
      const result = server.abortStagedLanydMigrationCatalog(sent(manifest))
      return result.aborted ? result : { ...result, durableAbsent: true as const }
    },
    abortByReference: async (reference) =>
      server.abortStagedLanydMigrationCatalogByReference(reference),
    stageChunk: async (request) => server.stageLanydMigrationSnapshotChunk(request),
    readCapabilities: async () => advertisedLanydMigrationDestinationCapabilities(),
    stageBlobChunk: async (request) => server.stageLanydMigrationBlobChunk(request)
  }
}
