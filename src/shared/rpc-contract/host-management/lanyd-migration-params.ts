import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import {
  MAX_LANYD_MIGRATION_BLOBS,
  LanydMigrationBlobDescriptorSchema
} from '../../lanyd-migration/lanyd-migration-blob-transfer'

// Let the handler parse/digest-check the manifest so malformed input receives a migration-specific refusal.
export const LanydMigrationCatalogParams = lazyZodSchema(() => z.object({ manifest: z.unknown() }))

// Optional: sent only to a blob-channel destination, so SSH and older peers see `{ manifest }`.
export const LanydMigrationCommitCatalogParams = lazyZodSchema(() =>
  LanydMigrationCatalogParams.extend({
    expectedBlobs: z
      .array(LanydMigrationBlobDescriptorSchema)
      .max(MAX_LANYD_MIGRATION_BLOBS)
      .optional()
  })
)

// The manifest's identity alone, for a request the whole manifest would overflow.
export const LanydMigrationCatalogReferenceParams = lazyZodSchema(() =>
  z.object({
    migrationId: z.string().min(1).max(256),
    manifestSha256: z.string().regex(/^[a-f0-9]{64}$/)
  })
)
