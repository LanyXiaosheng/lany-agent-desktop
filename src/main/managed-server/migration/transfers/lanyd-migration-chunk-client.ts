import { parseLanydMigrationSnapshotChunkResult } from '../../../../shared/lanyd-migration/lanyd-migration-scrollback'
import type {
  LanydMigrationSnapshotChunkRequest,
  LanydMigrationSnapshotChunkResult
} from '../../../../shared/lanyd-migration/lanyd-migration-scrollback'

import {
  findUnsupportedMigrationBlobKind,
  lanydMigrationBlobKindUnsupportedBlocker,
  parseLanydMigrationBlobChunkResult
} from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'

import type {
  LanydMigrationBlobChunkRequest,
  LanydMigrationBlobChunkResult
} from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'

import { parsePairingCode } from '../../../../shared/remote-runtime/pairing/pairing'
import type { CatalogRequestOptions } from '../catalog/lanyd-migration-request'
import { sendSupportedMigrationRequest } from '../catalog/lanyd-migration-request'

export async function stageRemoteLanydMigrationSnapshotChunk(
  pairingCode: string,
  request: LanydMigrationSnapshotChunkRequest,
  options: CatalogRequestOptions = {}
): Promise<LanydMigrationSnapshotChunkResult> {
  const pairing = parsePairingCode(pairingCode)
  if (!pairing) {
    throw new Error('lanyd_migration_pairing_code_invalid')
  }
  const response = await sendSupportedMigrationRequest(
    pairing,
    'lanyd.migration.stageSnapshotChunk',
    request,
    options
  )
  if (!response.ok) {
    throw new Error(`lanyd_migration_snapshot_failed:${response.error.message}`)
  }
  return parseLanydMigrationSnapshotChunkResult(response.result, request)
}

export async function stageRemoteLanydMigrationBlobChunk(
  pairingCode: string,
  request: LanydMigrationBlobChunkRequest,
  options: CatalogRequestOptions = {}
): Promise<LanydMigrationBlobChunkResult> {
  const pairing = parsePairingCode(pairingCode)
  if (!pairing) {
    throw new Error('lanyd_migration_pairing_code_invalid')
  }
  const response = await sendSupportedMigrationRequest(
    pairing,
    'lanyd.migration.stageBlobChunk',
    request,
    options,
    false,
    null,
    // Recheck every request so a downgraded destination cannot stage an unsupported blob kind.
    (capabilities) => {
      const unsupported = findUnsupportedMigrationBlobKind([request.blob], capabilities)
      if (unsupported) {
        throw new Error(lanydMigrationBlobKindUnsupportedBlocker(unsupported))
      }
    }
  )
  if (!response.ok) {
    throw new Error(`lanyd_migration_blob_failed:${response.error.message}`)
  }
  return parseLanydMigrationBlobChunkResult(response.result, request)
}
