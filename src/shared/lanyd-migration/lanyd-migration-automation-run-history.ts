/** Finished automation runs travel as one blob; the signed manifest carries only its digest, so run
 * history never bounds the manifest. Format changes require a new capability. */
import type { AutomationRun } from '../automations/history/automation-run'
import type { LanydMigrationBlobDescriptor } from './lanyd-migration-blob-transfer'
import {
  serializeLanydMigrationValue,
  type LanydMigrationAutomationRunHistoryRef,
  type LanydMigrationManifest
} from './lanyd-migration-manifest'
import { parseLanydMigrationCatalogPayload } from './lanyd-migration-manifest-validation'
import { requiredRecord } from './lanyd-migration-dormant-value-validation'

const LANYD_MIGRATION_AUTOMATION_RUN_HISTORY_VERSION = 1

/** Canonical, so a re-export of an unchanged source reproduces the journaled digest. */
export function serializeLanydMigrationAutomationRunHistory(
  runs: readonly AutomationRun[]
): string {
  return serializeLanydMigrationValue({
    version: LANYD_MIGRATION_AUTOMATION_RUN_HISTORY_VERSION,
    runs
  })
}

export function lanydMigrationAutomationRunHistoryBlob(
  ref: LanydMigrationAutomationRunHistoryRef
): LanydMigrationBlobDescriptor {
  return { blobKind: 'automation-run-history', key: 'migration', ...ref }
}

/** Blobs the manifest itself names; its commit is refused until they are staged. */
export function lanydMigrationManifestBlobs(
  manifest: Pick<LanydMigrationManifest, 'payload'>
): LanydMigrationBlobDescriptor[] {
  const ref = manifest.payload.dormantState?.automationRunHistory
  return ref ? [lanydMigrationAutomationRunHistoryBlob(ref)] : []
}

/** The manifest with its runs inline, validated against its own catalog as inline runs would be. */
export function withLanydMigrationAutomationRunHistory<
  T extends Pick<LanydMigrationManifest, 'payload'>
>(manifest: T, text: string): T {
  let document: unknown
  try {
    document = JSON.parse(text)
  } catch {
    throw new Error('lanyd_migration_automation_run_history_invalid')
  }
  const record = requiredRecord(document, 'lanyd_migration_automation_run_history_invalid')
  if (record.version !== LANYD_MIGRATION_AUTOMATION_RUN_HISTORY_VERSION) {
    throw new Error('lanyd_migration_automation_run_history_version_unsupported')
  }
  const { automationRunHistory: _ref, ...dormantState } = manifest.payload.dormantState ?? {}
  return {
    ...manifest,
    payload: parseLanydMigrationCatalogPayload({
      ...manifest.payload,
      dormantState: { ...dormantState, automationRuns: record.runs }
    })
  }
}
