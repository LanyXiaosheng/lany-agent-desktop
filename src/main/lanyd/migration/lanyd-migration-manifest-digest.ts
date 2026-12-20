import { createHash } from 'node:crypto'
import {
  lanydMigrationManifestHashInput,
  serializeLanydMigrationValue,
  type LanydMigrationManifest
} from '../../../shared/lanyd-migration/lanyd-migration-manifest'

export function computeLanydMigrationManifestSha256(
  manifest: Omit<LanydMigrationManifest, 'manifestSha256'>
): string {
  return createHash('sha256').update(lanydMigrationManifestHashInput(manifest)).digest('hex')
}

/** Hash the received manifest: unknown fields from newer peers are part of its signature. */
export function assertLanydMigrationManifestDigest(manifest: unknown): void {
  if (typeof manifest !== 'object' || manifest === null || Array.isArray(manifest)) {
    throw new Error('lanyd_migration_manifest_invalid')
  }
  const unsigned = Object.fromEntries(
    Object.entries(manifest).filter(([key]) => key !== 'manifestSha256')
  )
  const digest = createHash('sha256').update(serializeLanydMigrationValue(unsigned)).digest('hex')
  if (!('manifestSha256' in manifest) || digest !== manifest.manifestSha256) {
    throw new Error('lanyd_migration_manifest_digest_mismatch')
  }
}
