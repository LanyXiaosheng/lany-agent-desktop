import { createHash, randomUUID } from 'node:crypto'

import {
  LANYD_MIGRATION_MANIFEST_VERSION,
  parseLanydMigrationManifest
} from '../../../../../shared/lanyd-migration/lanyd-migration-manifest-validation'

import type {
  LanydMigrationCatalogPayload,
  LanydMigrationManifest
} from '../../../../../shared/lanyd-migration/lanyd-migration-manifest'

import {
  LANYD_MIGRATION_BLOB_KIND_CONTRACTS,
  type LanydMigrationBlobDescriptor
} from '../../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'

import {
  lanydMigrationAutomationRunHistoryBlob,
  serializeLanydMigrationAutomationRunHistory,
  withLanydMigrationAutomationRunHistory
} from '../../../../../shared/lanyd-migration/lanyd-migration-automation-run-history'

import type { SshTarget } from '../../../../../shared/remote-runtime/ssh/ssh-types'
import type { Store } from '../../../loading-store/store'
import { collectLanydMigrationSourceCatalog } from './lanyd-source-catalog'
import { computeLanydMigrationManifestSha256 } from '../../../../lanyd/migration/lanyd-migration-manifest-digest'
import {
  IDENTITY_LANYD_MIGRATION_PATH_REWRITER,
  rewriteLanydMigrationPayloadPaths,
  type LanydMigrationPathRewriter
} from '../../path-rewrite/lanyd-migration-path-rewrite'

import {
  LANYD_MIGRATION_MANIFEST_TOO_LARGE,
  describeOversizedLanydMigrationPayload
} from '../../../../managed-server/migration/catalog/lanyd-migration-payload-capacity'

import { formatFileSize } from '../../../../../shared/text/format-bytes'

import { hasDormantState } from '../dormancy/lanyd-migration-dormant-state'

export type LanydMigrationExportStore = Pick<
  Store,
  | 'collectLanydMigrationSourceDormantState'
  | 'getFolderWorkspaces'
  | 'getProjectGroups'
  | 'getRepos'
> & {
  /** Groups the server's record wins for: still read for row ownership, never exported. */
  serverOwnedProjectGroupIds?: ReadonlySet<string>
}

export type LanydMigrationManifestExportOptions = {
  migrationId?: string
  now?: () => Date
  destinationEnvironmentId?: string
  onlyCatalog?: LanydMigrationCatalogIds
  /** Maps source paths to destination paths before signing; identity for an SSH host. */
  rewrite?: LanydMigrationPathRewriter
  /** Re-export a journal written before run history moved out of the manifest, as it was signed. */
  inlineAutomationRuns?: boolean
}

export type LanydMigrationExportedBlob = {
  descriptor: LanydMigrationBlobDescriptor
  bytes: Buffer
}

export type LanydMigrationManifestExport = {
  manifest: LanydMigrationManifest
  /** The bytes of every blob the manifest names. */
  blobs: LanydMigrationExportedBlob[]
}

export function createLanydMigrationManifest(
  store: LanydMigrationExportStore,
  target: SshTarget,
  options: LanydMigrationManifestExportOptions = {}
): LanydMigrationManifest {
  return exportLanydMigrationManifest(store, target, options).manifest
}

export function exportLanydMigrationManifest(
  store: LanydMigrationExportStore,
  target: SshTarget,
  options: LanydMigrationManifestExportOptions = {}
): LanydMigrationManifestExport {
  const rewrite = options.rewrite ?? IDENTITY_LANYD_MIGRATION_PATH_REWRITER
  const collected = restrictCatalog(
    collectLanydMigrationSourceCatalog(store, target),
    options.onlyCatalog
  )
  const serverOwned = store.serverOwnedProjectGroupIds
  const sourcePayload = serverOwned
    ? {
        ...collected,
        projectGroups: collected.projectGroups.filter((group) => !serverOwned.has(group.id))
      }
    : collected
  const source = {
    sshTargetId: target.id,
    sshTargetGeneration: target.generation ?? null,
    targetLabel: target.label
  }
  const dormantState = store.collectLanydMigrationSourceDormantState(
    source,
    sourcePayload,
    options.destinationEnvironmentId
  )
  // Select dormant state using source identities before rewriting destination paths.
  const rewritten = rewriteLanydMigrationPayloadPaths(
    { ...sourcePayload, ...(hasDormantState(dormantState) ? { dormantState } : {}) },
    rewrite
  )
  const { payload, runHistory } = options.inlineAutomationRuns
    ? { payload: rewritten, runHistory: null }
    : moveAutomationRunsToBlob(rewritten)
  const unsigned = {
    version: LANYD_MIGRATION_MANIFEST_VERSION,
    migrationId: options.migrationId ?? randomUUID(),
    createdAt: (options.now ?? (() => new Date()))().toISOString(),
    source,
    payload,
    ...(options.destinationEnvironmentId
      ? { destinationEnvironmentId: options.destinationEnvironmentId }
      : {})
  }
  try {
    // Sign what the journal and the host read back: the parsed form (the parser keeps only the fields
    // it knows) of the JSON (a value with toJSON serializes differently), never the live objects.
    const { manifestSha256: _unsigned, ...normalized } = parseLanydMigrationManifest({
      ...JSON.parse(JSON.stringify(unsigned)),
      manifestSha256: UNSIGNED_DIGEST
    })
    if (runHistory) {
      // Refuse here what the destination's commit would refuse, while nothing is fenced.
      withLanydMigrationAutomationRunHistory(normalized, runHistory.bytes.toString('utf8'))
    }
    return {
      manifest: { ...normalized, manifestSha256: computeLanydMigrationManifestSha256(normalized) },
      blobs: runHistory ? [runHistory] : []
    }
  } catch (error) {
    if (error instanceof Error && error.message === LANYD_MIGRATION_MANIFEST_TOO_LARGE) {
      throw new Error(describeOversizedLanydMigrationPayload(payload))
    }
    throw error
  }
}

/** Run history scales with every run ever kept, so it travels beside the manifest, never in it. */
function moveAutomationRunsToBlob(payload: LanydMigrationCatalogPayload): {
  payload: LanydMigrationCatalogPayload
  runHistory: LanydMigrationExportedBlob | null
} {
  if (!payload.dormantState?.automationRuns?.length) {
    return { payload, runHistory: null }
  }
  const { automationRuns, ...dormantState } = payload.dormantState
  // The JSON round trip matches what the manifest's own normalization keeps.
  const bytes = Buffer.from(
    serializeLanydMigrationAutomationRunHistory(JSON.parse(JSON.stringify(automationRuns))),
    'utf8'
  )
  const maxBytes = LANYD_MIGRATION_BLOB_KIND_CONTRACTS['automation-run-history'].maxBytes
  if (bytes.length > maxBytes) {
    throw new Error(
      `This SSH host's automation run history is too large to move to its Lany Agent server ` +
        `(${formatFileSize(bytes.length, 'up')}, limit ${formatFileSize(maxBytes, 'down')}). ` +
        `Delete automations you no longer need from this host's projects; their run history goes ` +
        `with them. Then reconnect. ` +
        `(lanyd_migration_automation_run_history_too_large)`
    )
  }
  const ref = { sha256: createHash('sha256').update(bytes).digest('hex'), byteLength: bytes.length }
  return {
    payload: {
      ...payload,
      dormantState: { ...dormantState, automationRunHistory: ref }
    },
    runHistory: { descriptor: lanydMigrationAutomationRunHistoryBlob(ref), bytes }
  }
}

const UNSIGNED_DIGEST = '0'.repeat(64)

export type LanydMigrationCatalogIds = {
  repositoryIds: ReadonlySet<string>
  folderWorkspaceIds: ReadonlySet<string>
  projectGroupIds: ReadonlySet<string>
}

export function lanydMigrationCatalogIds(
  payloads: readonly LanydMigrationCatalogPayload[]
): LanydMigrationCatalogIds {
  return {
    repositoryIds: new Set(payloads.flatMap((p) => p.repositories.map((row) => row.id))),
    folderWorkspaceIds: new Set(payloads.flatMap((p) => p.folderWorkspaces.map((row) => row.id))),
    projectGroupIds: new Set(payloads.flatMap((p) => p.projectGroups.map((row) => row.id)))
  }
}

function restrictCatalog(
  payload: LanydMigrationCatalogPayload,
  ids: LanydMigrationCatalogIds | undefined
): LanydMigrationCatalogPayload {
  if (!ids) {
    return payload
  }
  return {
    repositories: payload.repositories.filter((row) => ids.repositoryIds.has(row.id)),
    folderWorkspaces: payload.folderWorkspaces.filter((row) => ids.folderWorkspaceIds.has(row.id)),
    projectGroups: payload.projectGroups.filter((row) => ids.projectGroupIds.has(row.id))
  }
}
