import { describe, expect, it } from 'vitest'
import type { AutomationRun } from '../../../../../shared/automations/history/automation-run'
import { LANYD_MIGRATION_BLOB_KIND_CONTRACTS } from '../../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import { serializeLanydMigrationAutomationRunHistory } from '../../../../../shared/lanyd-migration/lanyd-migration-automation-run-history'
import type { LanydMigrationDormantStatePayload } from '../../../../../shared/lanyd-migration/lanyd-migration-manifest'
import { exportLanydMigrationManifest } from './lanyd-migration-manifest-export'

function runWithError(error: string): AutomationRun {
  return {
    id: 'run-1',
    automationId: 'automation-1',
    title: 'Nightly',
    scheduledFor: 1_000,
    status: 'dispatch_failed',
    trigger: 'scheduled',
    workspaceId: null,
    sessionKind: 'terminal',
    chatSessionId: null,
    terminalSessionId: null,
    terminalPaneKey: null,
    terminalPtyId: null,
    outputSnapshot: null,
    precheckResult: null,
    usage: null,
    error,
    startedAt: 1_000,
    dispatchedAt: null,
    createdAt: 1_000
  }
}

function exportWithRunHistoryBytes(historyBytes: number) {
  const baseline = Buffer.byteLength(
    serializeLanydMigrationAutomationRunHistory([runWithError('')])
  )
  const dormantState: LanydMigrationDormantStatePayload = {
    version: 1,
    worktreeMeta: [],
    worktreeLineage: [],
    workspaceLineage: [],
    sparsePresets: [],
    retiredWorktreeNames: [],
    retiredWorktreeNamespaces: [],
    automationRuns: [runWithError('x'.repeat(historyBytes - baseline))]
  }
  return exportLanydMigrationManifest(
    {
      getRepos: () => [],
      getProjectGroups: () => [],
      getFolderWorkspaces: () => [],
      collectLanydMigrationSourceDormantState: () => dormantState
    },
    { id: 'ssh-1', label: 'Host', host: 'host.example.com', port: 22, username: 'deploy' }
  )
}

describe('exportLanydMigrationManifest run history cap', () => {
  it('never prints a history just over the cap as equal to it', () => {
    const maxBytes = LANYD_MIGRATION_BLOB_KIND_CONTRACTS['automation-run-history'].maxBytes
    expect(() => exportWithRunHistoryBytes(maxBytes + 10 * 1024)).toThrow(
      '(64.1 MB, limit 64.0 MB)'
    )
  })
})
