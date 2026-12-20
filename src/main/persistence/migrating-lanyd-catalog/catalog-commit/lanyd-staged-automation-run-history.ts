import {
  orcadMigrationAutomationRunHistoryBlob,
  withOrcadMigrationAutomationRunHistory
} from '../../../../shared/lanyd-migration/lanyd-migration-automation-run-history'
import type { OrcadMigrationManifest } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import { readOrcadMigrationBlob } from '../blob-transfer/lanyd-migration-blob-staging'

/** The manifest signs the history's digest, so its rows import with the catalog or not at all. */
export function withStagedAutomationRunHistory(
  manifest: OrcadMigrationManifest,
  blobRoot: string
): OrcadMigrationManifest {
  const ref = manifest.payload.dormantState?.automationRunHistory
  if (!ref) {
    return manifest
  }
  const descriptor = orcadMigrationAutomationRunHistoryBlob(ref)
  return withOrcadMigrationAutomationRunHistory(
    manifest,
    readOrcadMigrationBlob(manifest, blobRoot, descriptor).toString('utf8')
  )
}
