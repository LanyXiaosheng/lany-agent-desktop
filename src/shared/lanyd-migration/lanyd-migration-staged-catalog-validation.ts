import type { LanydMigrationStagedCatalog } from './lanyd-migration-manifest'
import {
  LANYD_MIGRATION_MANIFEST_VERSION,
  parseLanydMigrationManifest
} from './lanyd-migration-manifest-validation'
import { isRecord } from './lanyd-migration-manifest-fields'

export const MAX_LANYD_MIGRATION_STAGED_CATALOGS = 4

export function normalizeLanydMigrationStagedCatalogs(
  value: unknown
): LanydMigrationStagedCatalog[] {
  if (!Array.isArray(value)) {
    return []
  }
  const staged: LanydMigrationStagedCatalog[] = []
  const seen = new Set<string>()
  for (let index = value.length - 1; index >= 0; index--) {
    try {
      const entry = parseStagedCatalog(value[index])
      if (!seen.has(entry.manifest.migrationId)) {
        seen.add(entry.manifest.migrationId)
        staged.push(entry)
        if (staged.length === MAX_LANYD_MIGRATION_STAGED_CATALOGS) {
          break
        }
      }
    } catch {
      // Invalid staging cannot prove fencing; drop it fail-closed.
    }
  }
  // Keep the migration journal runnable in the documented Node 18 rollback slot.
  return staged.reduceRight<LanydMigrationStagedCatalog[]>((reversed, entry) => {
    reversed.push(entry)
    return reversed
  }, [])
}

function parseStagedCatalog(value: unknown): LanydMigrationStagedCatalog {
  if (!isRecord(value) || value.version !== LANYD_MIGRATION_MANIFEST_VERSION) {
    throw new Error('lanyd_migration_staged_catalog_invalid')
  }
  const stagedAt = typeof value.stagedAt === 'string' ? value.stagedAt : ''
  if (!Number.isFinite(Date.parse(stagedAt))) {
    throw new Error('lanyd_migration_staged_at_invalid')
  }
  return {
    version: LANYD_MIGRATION_MANIFEST_VERSION,
    manifest: parseLanydMigrationManifest(value.manifest),
    stagedAt
  }
}
