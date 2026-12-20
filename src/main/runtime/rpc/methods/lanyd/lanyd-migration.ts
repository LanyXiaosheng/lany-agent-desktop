import type { z } from 'zod'
import {
  LanydMigrationCatalogParams,
  LanydMigrationCatalogReferenceParams,
  LanydMigrationCommitCatalogParams
} from '../../../../../shared/rpc-contract/host-management/lanyd-migration-params'
import { parseLanydMigrationManifest } from '../../../../../shared/lanyd-migration/lanyd-migration-manifest-validation'
import { LanydMigrationSnapshotChunkRequestSchema } from '../../../../../shared/lanyd-migration/lanyd-migration-scrollback'
import { LanydMigrationBlobChunkRequestSchema } from '../../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import { assertLanydMigrationManifestDigest } from '../../../../lanyd/migration/lanyd-migration-manifest-digest'
import { assertLanydMigrationSourceServedHere } from '../../../../lanyd/migration/lanyd-migration-wsl-destination'
import { defineMethod, type RpcContext } from '../../core'

export const LANYD_MIGRATION_METHODS = [
  defineMethod({
    name: 'lanyd.migration.stageCatalog',
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydMigrationCatalogParams,
    handler: async (params, context) => {
      requireMigrationRuntimeClient(context)
      return context.runtime.stageLanydMigrationCatalog(migrationManifest(params), {
        signal: context.signal
      })
    }
  }),
  defineMethod({
    name: 'lanyd.migration.commitCatalog',
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydMigrationCommitCatalogParams,
    handler: async (params, context) => {
      requireMigrationRuntimeClient(context)
      return context.runtime.commitStagedLanydMigrationCatalog(migrationManifest(params), {
        signal: context.signal,
        ...(params.expectedBlobs ? { expectedBlobs: params.expectedBlobs } : {})
      })
    }
  }),
  defineMethod({
    name: 'lanyd.migration.stageSnapshotChunk',
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydMigrationSnapshotChunkRequestSchema,
    handler: async (params, context) => {
      requireMigrationRuntimeClient(context)
      return context.runtime.stageLanydMigrationSnapshotChunk(params)
    }
  }),
  // A separate method, not a field on stageSnapshotChunk: an older host would strip the field and
  // stage the bytes as a snapshot.
  defineMethod({
    name: 'lanyd.migration.stageBlobChunk',
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydMigrationBlobChunkRequestSchema,
    handler: async (params, context) => {
      requireMigrationRuntimeClient(context)
      return context.runtime.stageLanydMigrationBlobChunk(params)
    }
  }),
  defineMethod({
    name: 'lanyd.migration.abortCatalog',
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydMigrationCatalogParams,
    handler: async (params, context) => {
      requireMigrationRuntimeClient(context)
      return context.runtime.abortStagedLanydMigrationCatalog(migrationManifest(params), {
        signal: context.signal
      })
    }
  }),
  // Why a reference: a source fenced on a manifest no request can carry must still be releasable.
  defineMethod({
    name: 'lanyd.migration.abortCatalogByReference',
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydMigrationCatalogReferenceParams,
    handler: async (params, context) => {
      requireMigrationRuntimeClient(context)
      return context.runtime.abortStagedLanydMigrationCatalogByReference(params, {
        signal: context.signal
      })
    }
  }),
  defineMethod({
    name: 'lanyd.migration.catalogState',
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydMigrationCatalogParams,
    handler: async (params, context) => {
      requireMigrationRuntimeClient(context)
      return context.runtime.getLanydMigrationCatalogState(migrationManifest(params))
    }
  })
]

function migrationManifest(params: z.infer<typeof LanydMigrationCatalogParams>) {
  const manifest = parseLanydMigrationManifest(params.manifest)
  // Raw, not parsed: parsing drops fields this host predates, which a newer client signed.
  assertLanydMigrationManifestDigest(params.manifest)
  assertLanydMigrationSourceServedHere(manifest.source)
  return manifest
}

function requireMigrationRuntimeClient(context: RpcContext): void {
  if (context.clientKind !== 'runtime' || !context.pairedDeviceId) {
    throw new Error('lanyd_migration_runtime_client_required')
  }
}
