/** Check every blob kind against destination capabilities before uploading. Resume from staged offsets and confirm lost acknowledgements by re-reading state; never assume delivery or silently omit unsupported data. */
import {
  LANYD_MIGRATION_BLOB_CHUNK_BYTES,
  type LanydMigrationBlobChunkRequest,
  type LanydMigrationBlobChunkResult,
  type LanydMigrationBlobDescriptor,
  assertLanydMigrationBlobSet,
  findUnsupportedMigrationBlobKind,
  lanydMigrationBlobIdentity,
  lanydMigrationBlobKindUnsupportedBlocker,
  sameLanydMigrationBlob
} from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import type {
  LanydMigrationCatalogState,
  LanydMigrationManifest
} from '../../../../shared/lanyd-migration/lanyd-migration-manifest'

export type LanydMigrationBlobSource = {
  /** Return the descriptor's exact hashed bytes at offset, up to maxBytes. */
  readChunk: (
    descriptor: LanydMigrationBlobDescriptor,
    offset: number,
    maxBytes: number
  ) => Promise<Buffer>
}

export type LanydMigrationBlobDestination = {
  readCapabilities: () => Promise<readonly string[]>
  readState: (manifest: LanydMigrationManifest) => Promise<LanydMigrationCatalogState>
  stageChunk: (request: LanydMigrationBlobChunkRequest) => Promise<LanydMigrationBlobChunkResult>
}

/** Serve exported bytes, refusing any descriptor they were not exported as. */
export function exportedLanydMigrationBlobSource(
  blobs: readonly { descriptor: LanydMigrationBlobDescriptor; bytes: Buffer }[]
): LanydMigrationBlobSource {
  return {
    readChunk: async (descriptor, offset, maxBytes) => {
      const blob = blobs.find((entry) => sameLanydMigrationBlob(entry.descriptor, descriptor))
      if (!blob) {
        throw new Error(`lanyd_migration_source_blob_changed:${descriptor.blobKind}`)
      }
      return blob.bytes.subarray(offset, offset + maxBytes)
    }
  }
}

type LanydMigrationBlobTransfer = {
  source: LanydMigrationBlobSource
  manifest: LanydMigrationManifest
  blobs: readonly LanydMigrationBlobDescriptor[]
  destination: LanydMigrationBlobDestination
}

type StagedCatalogState = Extract<LanydMigrationCatalogState, { state: 'staged' }>

export async function transferLanydMigrationBlobs(
  transfer: LanydMigrationBlobTransfer
): Promise<void> {
  if (transfer.blobs.length === 0) {
    return
  }
  assertLanydMigrationBlobSet(transfer.blobs)
  const unsupported = findUnsupportedMigrationBlobKind(
    transfer.blobs,
    await transfer.destination.readCapabilities()
  )
  if (unsupported) {
    throw new Error(lanydMigrationBlobKindUnsupportedBlocker(unsupported))
  }
  const offsets = receivedOffsets(transfer, await readStagedState(transfer))
  for (const blob of transfer.blobs) {
    let offset = offsets.get(lanydMigrationBlobIdentity(blob)) ?? 0
    while (offset < blob.byteLength) {
      const bytes = await transfer.source.readChunk(
        blob,
        offset,
        Math.min(LANYD_MIGRATION_BLOB_CHUNK_BYTES, blob.byteLength - offset)
      )
      if (
        bytes.length === 0 ||
        bytes.length > LANYD_MIGRATION_BLOB_CHUNK_BYTES ||
        offset + bytes.length > blob.byteLength
      ) {
        throw new Error(`lanyd_migration_source_blob_changed:${blob.blobKind}`)
      }
      const request: LanydMigrationBlobChunkRequest = {
        migrationId: transfer.manifest.migrationId,
        manifestSha256: transfer.manifest.manifestSha256,
        blob: { ...blob },
        offset,
        bytesBase64: bytes.toString('base64')
      }
      offset = await stageChunkWithRecovery(transfer, request, offset + bytes.length)
    }
  }
  assertAllReceived(transfer, await readStagedState(transfer))
}

async function readStagedState(transfer: LanydMigrationBlobTransfer): Promise<StagedCatalogState> {
  const state = await transfer.destination.readState(transfer.manifest)
  if (state.state !== 'staged') {
    throw new Error('lanyd_migration_blob_catalog_not_staged')
  }
  return state
}

function receivedOffsets(
  transfer: LanydMigrationBlobTransfer,
  state: StagedCatalogState
): Map<string, number> {
  const wanted = new Map(transfer.blobs.map((blob) => [lanydMigrationBlobIdentity(blob), blob]))
  const offsets = new Map<string, number>()
  for (const upload of state.blobUploads ?? []) {
    const blob = wanted.get(lanydMigrationBlobIdentity(upload))
    // A reused key with different bytes is another capture; restaging would mix them.
    if (!blob || !sameLanydMigrationBlob(blob, upload)) {
      throw new Error(`lanyd_migration_blob_descriptor_conflict:${upload.blobKind}`)
    }
    offsets.set(lanydMigrationBlobIdentity(upload), upload.receivedBytes)
  }
  return offsets
}

function assertAllReceived(transfer: LanydMigrationBlobTransfer, state: StagedCatalogState): void {
  const received = receivedOffsets(transfer, state)
  for (const blob of transfer.blobs) {
    if (received.get(lanydMigrationBlobIdentity(blob)) !== blob.byteLength) {
      throw new Error(`lanyd_migration_blob_transfer_incomplete:${blob.blobKind}`)
    }
  }
}

async function stageChunkWithRecovery(
  transfer: LanydMigrationBlobTransfer,
  request: LanydMigrationBlobChunkRequest,
  expectedOffset: number
): Promise<number> {
  try {
    const result = await transfer.destination.stageChunk(request)
    if (result.receivedBytes !== expectedOffset) {
      throw new Error('lanyd_migration_blob_ack_invalid')
    }
    return result.receivedBytes
  } catch (error) {
    try {
      const observed = await transfer.destination.readState(transfer.manifest)
      const received =
        observed.state === 'staged'
          ? observed.blobUploads?.find(
              (entry) =>
                lanydMigrationBlobIdentity(entry) === lanydMigrationBlobIdentity(request.blob)
            )?.receivedBytes
          : undefined
      if (received === expectedOffset) {
        return received
      }
    } catch {
      // Unverifiable chunks retain the original failure.
    }
    throw error
  }
}
