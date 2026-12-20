import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { LanydMigrationManifest } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import {
  decodeLanydMigrationSnapshotChunk,
  type LanydMigrationSnapshotChunkRequest,
  type LanydMigrationSnapshotChunkResult,
  type LanydMigrationSnapshotUploadState,
  type LanydMigrationTerminalScrollbackSnapshot
} from '../../../../shared/lanyd-migration/lanyd-migration-scrollback'
import { syncDirectoryDurablySync } from '../../../filesystem/durable-file-write'
import {
  getTerminalScrollbackSnapshotPath,
  getTerminalScrollbackSnapshotRoot,
  type TerminalScrollbackSnapshotStorage
} from '../../../pty/scrollback/terminal-scrollback-snapshots'
import {
  appendLanydMigrationStagedChunk,
  ensureLanydMigrationDirectory,
  inspectLanydMigrationFinalFile,
  linkLanydMigrationStagedFile,
  lanydMigrationFileMatches,
  lanydMigrationStagedFileSize,
  lanydMigrationStagingDirectory,
  pruneLanydMigrationStagingDirectories,
  removeLanydMigrationStagingDirectory,
  requireStagedLanydMigrationManifest
} from '../blob-transfer/lanyd-migration-staged-file'

/** Only the staged manifest's snapshots may receive chunks; retried ranges must match. */
export function stageLanydMigrationSnapshotChunk(args: {
  stagedManifest: LanydMigrationManifest | null
  storage: TerminalScrollbackSnapshotStorage
  request: LanydMigrationSnapshotChunkRequest
}): LanydMigrationSnapshotChunkResult {
  const manifest = requireStagedLanydMigrationManifest(
    args.stagedManifest,
    args.request,
    'lanyd_migration_snapshot_catalog_not_staged'
  )
  const descriptor = requireDescriptor(manifest, args.request.ref)
  const bytes = decodeLanydMigrationSnapshotChunk(args.request.bytesBase64)
  ensureLanydMigrationDirectory(stagingDirectory(args.storage, manifest))
  const acknowledgedOffset = appendLanydMigrationStagedChunk({
    channel: 'snapshot',
    path: stagedSnapshotPath(args.storage, manifest, descriptor),
    offset: args.request.offset,
    bytes,
    byteLength: descriptor.byteLength
  })
  return {
    migrationId: args.request.migrationId,
    manifestSha256: args.request.manifestSha256,
    ref: args.request.ref,
    acknowledgedOffset
  }
}

export function inspectLanydMigrationSnapshotUploads(
  manifest: LanydMigrationManifest,
  storage: TerminalScrollbackSnapshotStorage
): LanydMigrationSnapshotUploadState[] | undefined {
  const snapshots = manifest.payload.dormantState?.terminalScrollbackSnapshots ?? []
  if (snapshots.length === 0) {
    return undefined
  }
  return snapshots.map((descriptor) => ({
    ...descriptor,
    receivedBytes:
      inspectFinalSnapshot(storage, descriptor) === 'matching'
        ? descriptor.byteLength
        : lanydMigrationStagedFileSize(
            stagedSnapshotPath(storage, manifest, descriptor),
            descriptor.byteLength
          )
  }))
}

export function assertLanydMigrationSnapshotsReady(
  manifest: LanydMigrationManifest,
  storage: TerminalScrollbackSnapshotStorage
): void {
  for (const upload of inspectLanydMigrationSnapshotUploads(manifest, storage) ?? []) {
    const finalStatus = inspectFinalSnapshot(storage, upload)
    if (finalStatus === 'conflict') {
      throw new Error(`lanyd_migration_snapshot_destination_conflict:${upload.ref}`)
    }
    if (upload.receivedBytes !== upload.byteLength) {
      throw new Error(`lanyd_migration_snapshot_incomplete:${upload.ref}`)
    }
    const path =
      finalStatus === 'matching'
        ? getTerminalScrollbackSnapshotPath(upload.ref, storage)
        : stagedSnapshotPath(storage, manifest, upload)
    if (!path || !lanydMigrationFileMatches(path, upload)) {
      throw new Error(`lanyd_migration_snapshot_digest_mismatch:${upload.ref}`)
    }
  }
}

export function commitLanydMigrationSnapshots(
  manifest: LanydMigrationManifest,
  storage: TerminalScrollbackSnapshotStorage
): void {
  const snapshots = manifest.payload.dormantState?.terminalScrollbackSnapshots ?? []
  assertLanydMigrationSnapshotsReady(manifest, storage)
  const root = getTerminalScrollbackSnapshotRoot(storage)
  mkdirSync(root, { recursive: true, mode: 0o700 })
  for (const descriptor of snapshots) {
    const finalPath = getTerminalScrollbackSnapshotPath(descriptor.ref, storage)
    if (!finalPath) {
      throw new Error('lanyd_migration_snapshot_ref_invalid')
    }
    linkLanydMigrationStagedFile({
      stagedPath: stagedSnapshotPath(storage, manifest, descriptor),
      finalPath,
      expected: descriptor,
      conflictError: `lanyd_migration_snapshot_destination_conflict:${descriptor.ref}`
    })
  }
  syncDirectoryDurablySync(root)
  removeLanydMigrationStagingDirectory(root, manifest)
}

export function abortLanydMigrationSnapshots(
  manifest: LanydMigrationManifest,
  storage: TerminalScrollbackSnapshotStorage
): void {
  removeLanydMigrationStagingDirectory(getTerminalScrollbackSnapshotRoot(storage), manifest)
}

export function pruneLanydMigrationSnapshotStaging(
  stagedManifests: readonly LanydMigrationManifest[],
  storage: TerminalScrollbackSnapshotStorage
): void {
  pruneLanydMigrationStagingDirectories(getTerminalScrollbackSnapshotRoot(storage), stagedManifests)
}

function requireDescriptor(
  manifest: LanydMigrationManifest,
  ref: string
): LanydMigrationTerminalScrollbackSnapshot {
  const descriptor = manifest.payload.dormantState?.terminalScrollbackSnapshots?.find(
    (entry) => entry.ref === ref
  )
  if (!descriptor) {
    throw new Error('lanyd_migration_snapshot_unknown')
  }
  return descriptor
}

function inspectFinalSnapshot(
  storage: TerminalScrollbackSnapshotStorage,
  descriptor: LanydMigrationTerminalScrollbackSnapshot
): 'absent' | 'matching' | 'conflict' {
  return inspectLanydMigrationFinalFile(
    getTerminalScrollbackSnapshotPath(descriptor.ref, storage),
    descriptor
  )
}

function stagingDirectory(
  storage: TerminalScrollbackSnapshotStorage,
  manifest: LanydMigrationManifest
): string {
  return lanydMigrationStagingDirectory(getTerminalScrollbackSnapshotRoot(storage), manifest)
}

function stagedSnapshotPath(
  storage: TerminalScrollbackSnapshotStorage,
  manifest: LanydMigrationManifest,
  descriptor: LanydMigrationTerminalScrollbackSnapshot
): string {
  return join(stagingDirectory(storage, manifest), `${descriptor.ref}.${descriptor.sha256}.part`)
}
