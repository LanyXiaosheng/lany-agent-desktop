/** Expose fenced-source checks/release through the cutover port; conversion owns terminal assessment, export and fence acquisition. */
import type { LanydMigrationSourceKind } from '../../../../shared/lanyd-migration/lanyd-migration-source-kind'
import type {
  LanydMigrationCatalogPayload,
  LanydMigrationManifest
} from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import type { LanydMigrationSourceCutover } from '../../../../shared/lanyd-migration/lanyd-migration-source-cutover'
import type {
  LanydMigrationExportedBlob,
  LanydMigrationManifestExportOptions
} from '../../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-migration-manifest-export'
import type {
  LanydMigrationFenceResult,
  LanydMigrationFenceState
} from '../../../ssh/migration-source/lanyd-migration-source-fence'
import type { LanydMigrationTerminalVerdict } from '../../../ssh/migration-source/lanyd-migration-terminal-gate'

export type LanydMigrationSourceCutoverPort = {
  /** Before every stage and commit; throws unless the fenced source still matches the journal.
   * Returns the bytes of the blobs its manifest names, which that match proves are the journaled ones. */
  verifyFence: (cutover: LanydMigrationSourceCutover) => LanydMigrationExportedBlob[]
  /** Drops the fence, then the journal; only on proof the destination holds nothing. */
  releaseFence: (cutover: LanydMigrationSourceCutover) => Promise<void>
}

type LanydMigrationFenceAcquireArgs = {
  destinationEnvironmentId: string
  destinationName: string
  terminalProof: LanydMigrationTerminalVerdict
  now?: () => Date
  signal?: AbortSignal
}

export type LanydMigrationSource = LanydMigrationSourceCutoverPort & {
  readonly kind: LanydMigrationSourceKind
  readonly journalKey: string
  collectCatalog: () => LanydMigrationCatalogPayload
  /** Rewrite paths before signing; export must not mutate source. */
  exportManifest: (options?: LanydMigrationManifestExportOptions) => LanydMigrationManifest
  /** Before the fence. Loss of contact is `unverifiable`, never `exited`. */
  assessTerminals: () => Promise<LanydMigrationTerminalVerdict>
  retireProvenExitedTerminals: (proof: LanydMigrationTerminalVerdict) => void
  /** Throws when the journal cannot be read: an unreadable record keeps the source fenced. */
  resolveFence: () => LanydMigrationFenceState
  /** Journal, then fence, then flush, then the terminal re-check under the fence. */
  acquireFence: (args: LanydMigrationFenceAcquireArgs) => Promise<LanydMigrationFenceResult>
}
