// The manifest omits blobs; descriptor filenames make staged uploads resumable after restart.
import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  LANYD_MIGRATION_BLOB_KINDS,
  assertLanydMigrationBlobSet,
  decodeLanydMigrationBlobChunk,
  lanydMigrationBlobIdentity,
  parseLanydMigrationBlobDescriptor,
  sameLanydMigrationBlob,
  type LanydMigrationBlobChunkRequest,
  type LanydMigrationBlobChunkResult,
  type LanydMigrationBlobDescriptor,
  type LanydMigrationBlobKind,
  type LanydMigrationBlobUploadState
} from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import type { LanydMigrationManifest } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import { syncDirectoryDurablySync } from '../../../filesystem/durable-file-write'
import {
  appendLanydMigrationStagedChunk,
  ensureLanydMigrationDirectory,
  inspectLanydMigrationFinalFile,
  linkLanydMigrationStagedFile,
  lanydMigrationFileMatches,
  lanydMigrationStagedFileSize,
  lanydMigrationStagingDirectory,
  lanydMigrationStagingKey,
  pruneLanydMigrationKeyedDirectories,
  pruneLanydMigrationStagingDirectories,
  removeLanydMigrationStagingDirectory,
  requireStagedLanydMigrationManifest,
  type LanydMigrationRequestIdentity
} from './lanyd-migration-staged-file'

const RECEIVED_DIRECTORY = 'received'
const STAGED_BLOB_NAME = /^([^.]+)\.([a-f0-9]{64})\.([1-9][0-9]*)\.part$/

type LanydMigrationBlobName = Pick<LanydMigrationBlobDescriptor, 'blobKind' | 'key'>

type ReceivedBlobPathResolver = (
  root: string,
  manifest: LanydMigrationRequestIdentity,
  descriptor: LanydMigrationBlobName
) => string

const receivedDirectoryPath: ReceivedBlobPathResolver = (root, manifest, descriptor) =>
  join(receivedBlobsDirectory(root, manifest), descriptor.blobKind, descriptor.key)

const RECEIVED_BLOB_DESTINATIONS: Record<LanydMigrationBlobKind, ReceivedBlobPathResolver> = {
  'terminal-restore-hints': receivedDirectoryPath,
  'shell-history': receivedDirectoryPath,
  'agent-session-records': receivedDirectoryPath,
  'terminal-history': receivedDirectoryPath,
  'automation-run-history': receivedDirectoryPath
}

export function getLanydMigrationReceivedBlobPath(
  root: string,
  manifest: LanydMigrationRequestIdentity,
  descriptor: LanydMigrationBlobName
): string {
  return RECEIVED_BLOB_DESTINATIONS[descriptor.blobKind](root, manifest, descriptor)
}

export function listLanydMigrationReceivedBlobNames(
  root: string,
  manifest: LanydMigrationRequestIdentity,
  blobKind: LanydMigrationBlobKind
): string[] {
  return readDirectory(join(receivedBlobsDirectory(root, manifest), blobKind))
}

export type LanydMigrationBlobChunkStaging = {
  stagedManifest: LanydMigrationManifest | null
  root: string
  request: LanydMigrationBlobChunkRequest
}

export function stageLanydMigrationBlobChunk(
  args: LanydMigrationBlobChunkStaging
): LanydMigrationBlobChunkResult {
  const manifest = requireStagedLanydMigrationManifest(
    args.stagedManifest,
    args.request,
    'lanyd_migration_blob_catalog_not_staged'
  )
  const descriptor = parseLanydMigrationBlobDescriptor(args.request.blob)
  const bytes = decodeLanydMigrationBlobChunk(args.request.bytesBase64)
  const staged = stagedBlobDescriptors(args.root, manifest)
  const existing = staged.find(
    (entry) => lanydMigrationBlobIdentity(entry) === lanydMigrationBlobIdentity(descriptor)
  )
  if (existing && !sameLanydMigrationBlob(existing, descriptor)) {
    // Replacing staged bytes requires abort and restage.
    throw new Error(`lanyd_migration_blob_descriptor_conflict:${descriptor.blobKind}`)
  }
  if (!existing) {
    assertLanydMigrationBlobSet([...staged, descriptor])
  }
  const path = stagedBlobPath(args.root, manifest, descriptor)
  ensureLanydMigrationDirectory(dirname(path))
  const receivedBytes = appendLanydMigrationStagedChunk({
    channel: 'blob',
    path,
    offset: args.request.offset,
    bytes,
    byteLength: descriptor.byteLength
  })
  return {
    migrationId: args.request.migrationId,
    manifestSha256: args.request.manifestSha256,
    blobKind: descriptor.blobKind,
    key: descriptor.key,
    receivedBytes
  }
}

export function inspectLanydMigrationBlobUploads(
  manifest: LanydMigrationManifest,
  root: string
): LanydMigrationBlobUploadState[] | undefined {
  const uploads = stagedBlobDescriptors(root, manifest).map((descriptor) => ({
    ...descriptor,
    receivedBytes:
      inspectReceivedBlob(root, manifest, descriptor) === 'matching'
        ? descriptor.byteLength
        : lanydMigrationStagedFileSize(
            stagedBlobPath(root, manifest, descriptor),
            descriptor.byteLength
          )
  }))
  return uploads.length > 0 ? uploads : undefined
}

export function assertLanydMigrationBlobsReady(
  manifest: LanydMigrationManifest,
  root: string
): void {
  for (const upload of inspectLanydMigrationBlobUploads(manifest, root) ?? []) {
    const label = `${upload.blobKind}:${upload.key}`
    const finalStatus = inspectReceivedBlob(root, manifest, upload)
    if (finalStatus === 'conflict') {
      throw new Error(`lanyd_migration_blob_destination_conflict:${label}`)
    }
    if (upload.receivedBytes !== upload.byteLength) {
      throw new Error(`lanyd_migration_blob_incomplete:${label}`)
    }
    if (
      finalStatus !== 'matching' &&
      !lanydMigrationFileMatches(stagedBlobPath(root, manifest, upload), upload)
    ) {
      throw new Error(`lanyd_migration_blob_digest_mismatch:${label}`)
    }
  }
}

/** Verified staged files; call after assertLanydMigrationBlobsReady in the same synchronous turn. */
export function stagedLanydMigrationBlobFiles(
  manifest: LanydMigrationManifest,
  root: string
): { descriptor: LanydMigrationBlobDescriptor; path: string }[] {
  return stagedBlobDescriptors(root, manifest).map((descriptor) => ({
    descriptor,
    path: stagedBlobPath(root, manifest, descriptor)
  }))
}

/** A blob's verified bytes, staged or already moved to received by an earlier commit attempt. */
export function readLanydMigrationBlob(
  manifest: LanydMigrationManifest,
  root: string,
  descriptor: LanydMigrationBlobDescriptor
): Buffer {
  for (const path of [
    stagedBlobPath(root, manifest, descriptor),
    getLanydMigrationReceivedBlobPath(root, manifest, descriptor)
  ]) {
    if (lanydMigrationFileMatches(path, descriptor)) {
      return readFileSync(path)
    }
  }
  throw new Error(`lanyd_migration_blob_incomplete:${descriptor.blobKind}:${descriptor.key}`)
}

/** Reject missing or extra blobs, including leftovers from another capture. */
export function assertLanydMigrationBlobSetMatches(
  manifest: LanydMigrationManifest,
  root: string,
  expected: readonly LanydMigrationBlobDescriptor[]
): void {
  assertLanydMigrationBlobSet(expected)
  const wanted = new Map(expected.map((entry) => [lanydMigrationBlobIdentity(entry), entry]))
  const staged = stagedBlobDescriptors(root, manifest)
  const stagedIds = new Set(staged.map(lanydMigrationBlobIdentity))
  for (const descriptor of staged) {
    const match = wanted.get(lanydMigrationBlobIdentity(descriptor))
    if (!match || !sameLanydMigrationBlob(match, descriptor)) {
      throw blobSetMismatch(descriptor)
    }
  }
  for (const identity of receivedBlobIdentities(root, manifest)) {
    if (!wanted.has(identity)) {
      throw new Error('lanyd_migration_blob_set_mismatch')
    }
  }
  for (const descriptor of expected) {
    // Previous commit attempts may have moved these bytes to received.
    if (
      !stagedIds.has(lanydMigrationBlobIdentity(descriptor)) &&
      inspectReceivedBlob(root, manifest, descriptor) !== 'matching'
    ) {
      throw blobSetMismatch(descriptor)
    }
  }
}

/** Call assertLanydMigrationBlobsReady in the same synchronous turn so no chunk can change verified bytes. */
export function commitLanydMigrationBlobs(manifest: LanydMigrationManifest, root: string): void {
  const directories = new Set<string>()
  for (const descriptor of stagedBlobDescriptors(root, manifest)) {
    const finalPath = getLanydMigrationReceivedBlobPath(root, manifest, descriptor)
    ensureLanydMigrationDirectory(dirname(finalPath))
    linkLanydMigrationStagedFile({
      stagedPath: stagedBlobPath(root, manifest, descriptor),
      finalPath,
      expected: descriptor,
      conflictError: `lanyd_migration_blob_destination_conflict:${descriptor.blobKind}:${descriptor.key}`
    })
    directories.add(dirname(finalPath))
  }
  for (const directory of directories) {
    syncDirectoryDurablySync(directory)
  }
  removeLanydMigrationStagingDirectory(root, manifest)
}

/** Also remove blobs moved by a commit that never landed. */
export function abortLanydMigrationBlobs(manifest: LanydMigrationManifest, root: string): void {
  removeLanydMigrationStagingDirectory(root, manifest)
  rmSync(receivedBlobsDirectory(root, manifest), { recursive: true, force: true })
}

export function pruneLanydMigrationBlobStaging(
  stagedManifests: readonly LanydMigrationManifest[],
  committedMigrations: readonly LanydMigrationRequestIdentity[],
  root: string
): void {
  pruneLanydMigrationStagingDirectories(root, stagedManifests)
  pruneLanydMigrationKeyedDirectories(join(root, RECEIVED_DIRECTORY), [
    ...stagedManifests,
    ...committedMigrations
  ])
}

function blobSetMismatch(descriptor: LanydMigrationBlobDescriptor): Error {
  return new Error(`lanyd_migration_blob_set_mismatch:${descriptor.blobKind}:${descriptor.key}`)
}

function receivedBlobIdentities(root: string, manifest: LanydMigrationManifest): string[] {
  const received = receivedBlobsDirectory(root, manifest)
  return LANYD_MIGRATION_BLOB_KINDS.flatMap((blobKind) =>
    readDirectory(join(received, blobKind)).map((key) =>
      lanydMigrationBlobIdentity({ blobKind, key })
    )
  )
}

function stagedBlobDescriptors(
  root: string,
  manifest: LanydMigrationManifest
): LanydMigrationBlobDescriptor[] {
  const staging = lanydMigrationStagingDirectory(root, manifest)
  const descriptors: LanydMigrationBlobDescriptor[] = []
  for (const blobKind of LANYD_MIGRATION_BLOB_KINDS) {
    for (const name of readDirectory(join(staging, blobKind))) {
      const match = STAGED_BLOB_NAME.exec(name)
      if (!match) {
        continue
      }
      try {
        descriptors.push(
          parseLanydMigrationBlobDescriptor({
            blobKind,
            key: match[1],
            sha256: match[2],
            byteLength: Number(match[3])
          })
        )
      } catch {
        // Foreign names cannot belong to the staged set.
      }
    }
  }
  return descriptors
}

function readDirectory(path: string): string[] {
  try {
    return readdirSync(path).sort()
  } catch {
    return []
  }
}

function inspectReceivedBlob(
  root: string,
  manifest: LanydMigrationManifest,
  descriptor: LanydMigrationBlobDescriptor
): 'absent' | 'matching' | 'conflict' {
  return inspectLanydMigrationFinalFile(
    getLanydMigrationReceivedBlobPath(root, manifest, descriptor),
    descriptor
  )
}

function receivedBlobsDirectory(root: string, manifest: LanydMigrationRequestIdentity): string {
  return join(root, RECEIVED_DIRECTORY, lanydMigrationStagingKey(manifest))
}

function stagedBlobPath(
  root: string,
  manifest: LanydMigrationManifest,
  descriptor: LanydMigrationBlobDescriptor
): string {
  return join(
    lanydMigrationStagingDirectory(root, manifest),
    descriptor.blobKind,
    `${descriptor.key}.${descriptor.sha256}.${descriptor.byteLength}.part`
  )
}
