import {
  lanydMigrationAutomationRunHistoryBlob,
  withLanydMigrationAutomationRunHistory
} from '../../../../shared/lanyd-migration/lanyd-migration-automation-run-history'
import type { LanydMigrationManifest } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import { readLanydMigrationBlob } from '../blob-transfer/lanyd-migration-blob-staging'

/** The manifest signs the history's digest, so its rows import with the catalog or not at all. */
export function withStagedAutomationRunHistory(
  manifest: LanydMigrationManifest,
  blobRoot: string
): LanydMigrationManifest {
  const ref = manifest.payload.dormantState?.automationRunHistory
  if (!ref) {
    return manifest
  }
  const descriptor = lanydMigrationAutomationRunHistoryBlob(ref)
  return withLanydMigrationAutomationRunHistory(
    manifest,
    readLanydMigrationBlob(manifest, blobRoot, descriptor).toString('utf8')
  )
}
