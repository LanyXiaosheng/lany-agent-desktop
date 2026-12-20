import { hasModernAutomationLaunchSetup } from '../../../../shared/automations/launch/automation-launch-setup'
import { automationCanonicalLaunchSetup } from '../../../../shared/automations/launch/automation-canonical-launch-setup'
import { AUTOMATION_LAUNCH_SETUP_RUNTIME_CAPABILITY } from '../../../../shared/automations/automation-runtime-capabilities'
import {
  parseLanydMigrationCatalogAbortResult,
  parseLanydMigrationCatalogState
} from '../../../../shared/lanyd-migration/lanyd-migration-catalog-state'

import type {
  LanydMigrationCatalogAbortResult,
  LanydMigrationCatalogState,
  LanydMigrationManifest
} from '../../../../shared/lanyd-migration/lanyd-migration-manifest'

import {
  findUnsupportedMigrationBlobKind,
  lanydMigrationBlobKindUnsupportedBlocker
} from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'

import type { LanydMigrationBlobDescriptor } from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import { lanydMigrationManifestBlobs } from '../../../../shared/lanyd-migration/lanyd-migration-automation-run-history'
import { parsePairingCode } from '../../../../shared/remote-runtime/pairing/pairing'
import { assertLanydMigrationRequestFits } from './lanyd-migration-request-budget'
import { hasExtraAgentArgs } from '../../../../shared/agent-launch/startup/automation-extra-agent-args'
import { requiredLanydMigrationSourceCapability } from '../../../../shared/lanyd-migration/lanyd-migration-source-kind'
import type { CatalogRequestOptions } from './lanyd-migration-request'
import { sendSupportedMigrationRequest } from './lanyd-migration-request'

type LanydCatalogMigrationOperation = 'abort' | 'commit' | 'stage' | 'state'

const METHOD_BY_OPERATION: Record<LanydCatalogMigrationOperation, string> = {
  abort: 'lanyd.migration.abortCatalog',
  commit: 'lanyd.migration.commitCatalog',
  stage: 'lanyd.migration.stageCatalog',
  state: 'lanyd.migration.catalogState'
}

export function stageRemoteLanydMigrationCatalog(
  pairingCode: string,
  manifest: LanydMigrationManifest,
  options: CatalogRequestOptions = {}
): Promise<LanydMigrationCatalogState> {
  return requestCatalogState(pairingCode, 'stage', manifest, options)
}

/** Expected blobs make the destination refuse incomplete commits. */
export async function commitRemoteLanydMigrationCatalog(
  pairingCode: string,
  manifest: LanydMigrationManifest,
  options: CatalogRequestOptions & {
    expectedBlobs?: readonly LanydMigrationBlobDescriptor[]
  } = {}
): Promise<LanydMigrationCatalogState> {
  const result = await request(pairingCode, 'commit', manifest, options, options.expectedBlobs)
  return parseLanydMigrationCatalogState(result, manifest)
}

export function readRemoteLanydMigrationCatalogState(
  pairingCode: string,
  manifest: LanydMigrationManifest,
  options: CatalogRequestOptions = {}
): Promise<LanydMigrationCatalogState> {
  return requestCatalogState(pairingCode, 'state', manifest, options)
}

export async function abortRemoteLanydMigrationCatalog(
  pairingCode: string,
  manifest: LanydMigrationManifest,
  options: CatalogRequestOptions = {}
): Promise<LanydMigrationCatalogAbortResult> {
  const result = await request(pairingCode, 'abort', manifest, options)
  const parsed = parseLanydMigrationCatalogAbortResult(result, manifest)
  // Older already-absent replies prove no durability, unlike real aborts.
  if (parsed.state === 'absent' && !parsed.aborted && parsed.durableAbsent !== true) {
    throw new Error('lanyd_migration_abort_durability_unverifiable:destination_update_required')
  }
  return parsed
}

async function requestCatalogState(
  pairingCode: string,
  operation: Exclude<LanydCatalogMigrationOperation, 'abort'>,
  manifest: LanydMigrationManifest,
  options: CatalogRequestOptions
): Promise<LanydMigrationCatalogState> {
  const result = await request(pairingCode, operation, manifest, options)
  return parseLanydMigrationCatalogState(result, manifest)
}

async function request(
  pairingCode: string,
  operation: LanydCatalogMigrationOperation,
  manifest: LanydMigrationManifest,
  options: CatalogRequestOptions,
  expectedBlobs: readonly LanydMigrationBlobDescriptor[] = []
): Promise<unknown> {
  const pairing = parsePairingCode(pairingCode)
  if (!pairing) {
    throw new Error('lanyd_migration_pairing_code_invalid')
  }
  // Preserve exact { manifest } wire shape for blob-free and SSH moves.
  const params = expectedBlobs.length > 0 ? { manifest, expectedBlobs } : { manifest }
  // Validation-size limits can exceed sealed-frame capacity; reject before the host closes the socket.
  assertLanydMigrationRequestFits(params)
  const imports = operation === 'stage' || operation === 'commit'
  const carriesExtraAgentArgs =
    imports &&
    (manifest.payload.dormantState?.automations ?? []).some((automation) =>
      hasExtraAgentArgs(automation.extraAgentArgs)
    )
  // An older host would drop the blob a manifest names and import without its rows.
  const requiredBlobs = imports
    ? [...expectedBlobs, ...lanydMigrationManifestBlobs(manifest)]
    : expectedBlobs
  const response = await sendSupportedMigrationRequest(
    pairing,
    METHOD_BY_OPERATION[operation],
    params,
    options,
    carriesExtraAgentArgs,
    // Recheck source capabilities on every operation; older hosts may misparse non-SSH sources.
    requiredLanydMigrationSourceCapability(manifest.source),
    // Hosts without blob capability would strip expectedBlobs and commit unchecked.
    (capabilities) => {
      if (
        imports &&
        (manifest.payload.dormantState?.automations ?? []).some((automation) =>
          hasModernAutomationLaunchSetup(automationCanonicalLaunchSetup(automation))
        ) &&
        !capabilities.includes(AUTOMATION_LAUNCH_SETUP_RUNTIME_CAPABILITY)
      ) {
        throw new Error(
          'Update Lany Agent on the destination host to keep automation agent launch settings.'
        )
      }
      const unsupported = findUnsupportedMigrationBlobKind(requiredBlobs, capabilities)
      if (unsupported) {
        throw new Error(lanydMigrationBlobKindUnsupportedBlocker(unsupported))
      }
    }
  )
  if (!response.ok) {
    throw new Error(`lanyd_migration_${operation}_failed:${response.error.message}`)
  }
  return response.result
}
