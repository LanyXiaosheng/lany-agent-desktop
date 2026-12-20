import type { LanydMigrationManifest } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import {
  REMOTE_RUNTIME_MAX_INBOUND_REQUEST_JSON_BYTES,
  REMOTE_RUNTIME_REQUEST_ENVELOPE_RESERVE_BYTES
} from '../../../../shared/remote-runtime/remote-runtime-memory-limits'
import { describeOversizedLanydMigrationPayload } from './lanyd-migration-payload-capacity'

/** The largest catalog-request params that still fit the host's sealed inbound frame. */
export const LANYD_MIGRATION_REQUEST_PARAMS_BUDGET_BYTES =
  REMOTE_RUNTIME_MAX_INBOUND_REQUEST_JSON_BYTES - REMOTE_RUNTIME_REQUEST_ENVELOPE_RESERVE_BYTES

/** Reject oversized manifest requests before fencing: stage/state/full abort would all exceed the sealed frame and close its socket. */
export function assertLanydMigrationRequestFits(params: {
  manifest: LanydMigrationManifest
}): void {
  if (!lanydMigrationRequestFits(params)) {
    throw new Error(
      describeOversizedLanydMigrationPayload(
        params.manifest.payload,
        LANYD_MIGRATION_REQUEST_PARAMS_BUDGET_BYTES
      )
    )
  }
}

export function lanydMigrationRequestFits(params: { manifest: LanydMigrationManifest }): boolean {
  return (
    Buffer.byteLength(JSON.stringify(params), 'utf8') <= LANYD_MIGRATION_REQUEST_PARAMS_BUDGET_BYTES
  )
}
