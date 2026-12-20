import { encodePairingOffer } from '../../../shared/remote-runtime/pairing/pairing'
import {
  getPreferredPairingOffer,
  type KnownRuntimeEnvironment
} from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import { disconnectRegisteredSshTarget } from '../../ipc/ssh/ssh-session-teardown'
import type { LanydMigrationDestinationCatalog } from '../migration/cutover/lanyd-migration-cutover-coordinator'
import {
  abortRemoteLanydMigrationCatalog,
  commitRemoteLanydMigrationCatalog,
  readRemoteLanydMigrationCatalogState,
  stageRemoteLanydMigrationCatalog
} from '../migration/catalog/lanyd-migration-catalog-client'
import {
  listRemoteLanydRepositories,
  type LanydServerRepository
} from '../migration/linking/lanyd-server-repositories'
import {
  stageRemoteLanydMigrationBlobChunk,
  stageRemoteLanydMigrationSnapshotChunk
} from '../migration/transfers/lanyd-migration-chunk-client'
import { readRemoteLanydMigrationCapabilities } from '../migration/catalog/lanyd-migration-capabilities-client'
import { abortRemoteLanydMigrationCatalogByReference } from '../migration/catalog/lanyd-migration-catalog-reference-client'
import {
  enableRemoteLanydAutomation,
  type EnableServerAutomation
} from '../../persistence/migrating-lanyd-catalog/retained-source/lanyd-migration-moved-automations'
import { censusHostRelayTerminalsFor } from '../../ssh/legacy-relay/endpoints/ssh-host-relay-census-for-target'
import { isBridgeableLease } from '../../ssh/legacy-relay/bridge/legacy-relay-bridge-leases'
import type { LanydManagedConversionArgs } from './lanyd-runtime-conversion'

import {
  listRemoteLanydFolderCatalog,
  type LanydServerFolderCatalog
} from '../migration/linking/lanyd-server-folder-workspaces'

export function lanydMigrationDestinationFor(
  environment: KnownRuntimeEnvironment
): LanydMigrationDestinationCatalog {
  const pairingCode = encodePairingOffer(getPreferredPairingOffer(environment))
  const options = environment.runtimeId ? { expectedRuntimeId: environment.runtimeId } : {}
  return {
    readState: (manifest) => readRemoteLanydMigrationCatalogState(pairingCode, manifest, options),
    stage: (manifest) => stageRemoteLanydMigrationCatalog(pairingCode, manifest, options),
    commit: (manifest) => commitRemoteLanydMigrationCatalog(pairingCode, manifest, options),
    abort: (manifest) => abortRemoteLanydMigrationCatalog(pairingCode, manifest, options),
    abortByReference: (manifest) =>
      abortRemoteLanydMigrationCatalogByReference(pairingCode, manifest, options),
    stageChunk: (request) => stageRemoteLanydMigrationSnapshotChunk(pairingCode, request, options),
    readCapabilities: () => readRemoteLanydMigrationCapabilities(pairingCode, options),
    stageBlobChunk: (request) => stageRemoteLanydMigrationBlobChunk(pairingCode, request, options)
  }
}

export function lanydServerRepositoriesFor(
  environment: KnownRuntimeEnvironment
): Promise<LanydServerRepository[]> {
  const pairingCode = encodePairingOffer(getPreferredPairingOffer(environment))
  return listRemoteLanydRepositories(
    pairingCode,
    environment.runtimeId ? { expectedRuntimeId: environment.runtimeId } : {}
  )
}

export function lanydServerFolderCatalogFor(
  environment: KnownRuntimeEnvironment
): Promise<LanydServerFolderCatalog> {
  const pairingCode = encodePairingOffer(getPreferredPairingOffer(environment))
  return listRemoteLanydFolderCatalog(
    pairingCode,
    environment.runtimeId ? { expectedRuntimeId: environment.runtimeId } : {}
  )
}

export function lanydServerAutomationEnablerFor(
  environment: KnownRuntimeEnvironment
): EnableServerAutomation {
  const pairingCode = encodePairingOffer(getPreferredPairingOffer(environment))
  const options = environment.runtimeId ? { expectedRuntimeId: environment.runtimeId } : {}
  return (automation) => enableRemoteLanydAutomation(pairingCode, automation, options)
}

export function conversionCollaborators(): Pick<
  LanydManagedConversionArgs,
  | 'destinationFor'
  | 'serverRepositoriesFor'
  | 'serverFolderCatalogFor'
  | 'serverAutomationEnablerFor'
  | 'censusHost'
  | 'isBridgedPaneLease'
  | 'releaseDirectSession'
> {
  return {
    destinationFor: lanydMigrationDestinationFor,
    serverRepositoriesFor: lanydServerRepositoriesFor,
    serverFolderCatalogFor: lanydServerFolderCatalogFor,
    serverAutomationEnablerFor: lanydServerAutomationEnablerFor,
    censusHost: (target) => censusHostRelayTerminalsFor(target)(),
    isBridgedPaneLease: isBridgeableLease,
    releaseDirectSession: disconnectRegisteredSshTarget
  }
}
