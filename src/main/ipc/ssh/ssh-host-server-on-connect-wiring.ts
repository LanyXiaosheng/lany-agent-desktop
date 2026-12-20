import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import {
  getManagedLanydFenceEnvironmentId,
  managedLanydServerName
} from '../../../shared/remote-runtime/ssh/managed-lanyd-ssh-owner'
import { listEnvironments } from '../../../shared/remote-runtime/host-store/runtime-environment-store'
import { findLanydMigrationSourceCutoverForTarget } from '../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'
import { abandonLanydConversion } from '../../managed-server/migration/cutover/lanyd-conversion-abandon'
import { retainLanydMigrationSource } from '../../persistence/migrating-lanyd-catalog/retained-source/lanyd-migration-source-retention'
import { enableMovedLanydAutomationsForTarget } from '../../persistence/migrating-lanyd-catalog/retained-source/lanyd-migration-moved-automations'
import { hasLanydTemplate } from '../../lanyd/artifact-slots/lanyd-artifact-materializer'
import { isLanydHostUnavailableFixableOnHost } from '../../lanyd/diagnostics/lanyd-host-unavailable'
import { managedServerUpdateDeps } from '../../ssh/host-server/managed-server-update-deps'
import { ensureLanydManagedTunnel } from '../../managed-server/lifecycle/lanyd-managed-tunnel'
import { verifyLanydManagedServing } from '../../managed-server/lifecycle/lanyd-managed-serving-verify'
import { convertSshTargetToManagedLanyd } from '../../managed-server/lifecycle/lanyd-runtime-conversion'
import {
  lanydMigrationDestinationFor,
  lanydServerAutomationEnablerFor,
  lanydServerFolderCatalogFor,
  lanydServerRepositoriesFor
} from '../../managed-server/lifecycle/lanyd-runtime-conversion-wiring'
import { createManagedLanydEnvironment } from '../../managed-server/lifecycle/lanyd-runtime-deployment'
import type { HostServerOnConnectDeps } from '../../ssh/host-server/ssh-host-server-on-connect'
import {
  censusSshHostRelaysBeforeSession,
  relayTerminalsOnConnect
} from '../../ssh/legacy-relay/endpoints/ssh-host-relay-terminals-on-connect'
import { requireManagedLanydInfrastructure } from '../../managed-server/lifecycle/lanyd-managed-runtime-context'
import { censusHostRelayTerminalsFor } from '../../ssh/legacy-relay/endpoints/ssh-host-relay-census-for-target'
import { setSshHostServerStatus } from '../../ssh/host-server/ssh-host-server-status'
import { trackSshHostServerEvent } from '../../ssh/host-server/ssh-host-server-telemetry'
import { knownSshHostPlatform } from '../../ssh/remote-host/ssh-host-platform-memo'
import { knownLanydTunnelTransport } from '../../managed-server/lifecycle/lanyd-tunnel-transport-memo'
import { getSshTargetRegistryStore } from '../../ssh/targets/ssh-target-registry'
import { releaseUnreachableLanydSetup } from '../../managed-server/migration/cutover/lanyd-unreachable-setup-release'
import { broadcastSshState } from './ssh-renderer-broadcast'
import { connectInFlight } from './ssh-connect-attempt-registry'
import { startLegacyRelayBridge } from '../../ssh/legacy-relay/bridge/legacy-relay-bridge-loaded'
import { isBridgeableLease } from '../../ssh/legacy-relay/bridge/legacy-relay-bridge-leases'

export function hostServerOnConnectDeps(userDataPath: string): HostServerOnConnectDeps {
  const registry = getSshTargetRegistryStore()!
  const claims = registry.getLanydRuntimeClaims()
  const store = registry.getLanydMigrationSource()
  const appVersion = getAppEnvironment().getVersion()
  const isRegistered = async (environmentId: string): Promise<boolean> =>
    (await listEnvironments(userDataPath)).some((entry) => entry.id === environmentId)
  return {
    // A fence alone may be unfinished setup; only registered servers count.
    managedEnvironmentId: async (target) => {
      const environmentId = getManagedLanydFenceEnvironmentId(target)
      return environmentId && (await isRegistered(environmentId)) ? environmentId : null
    },
    ensureTunnel: async (environmentId) => {
      await ensureLanydManagedTunnel(userDataPath, environmentId)
    },
    ensureServing: (environmentId) => verifyLanydManagedServing(userDataPath, environmentId),
    retainCommittedSource: async (target) => {
      const head = findLanydMigrationSourceCutoverForTarget(userDataPath, target.id)
      if (head?.phase !== 'destination-committed') {
        return 0
      }
      await retainLanydMigrationSource(userDataPath, head.migrationId, store)
      // Retry what earlier connects could not reach the server to re-enable.
      const environment = (await listEnvironments(userDataPath)).find(
        (entry) => entry.id === head.destinationEnvironmentId
      )
      return environment
        ? enableMovedLanydAutomationsForTarget(
            userDataPath,
            target.id,
            lanydServerAutomationEnablerFor(environment)
          )
        : 0
    },
    hasTemplate: hasLanydTemplate,
    recordedUnavailable: (target) =>
      target.managedServerUnavailable?.appVersion === appVersion
        ? target.managedServerUnavailable.reason
        : null,
    recordUnavailable: (target, reason) => {
      if (!isLanydHostUnavailableFixableOnHost(reason)) {
        registry.updateTarget(target.id, { managedServerUnavailable: { reason, appVersion } })
      }
    },
    ...managedServerUpdateDeps(userDataPath),
    isEmptyHost: (target) => {
      // An interrupted empty-host deploy passes its own claim, recorded by its provisioning intent.
      const environmentId = getManagedLanydFenceEnvironmentId(target)
      return claims.preflight(
        target.id,
        environmentId
          ? { environmentId, recorded: target.lanydProvisioning !== undefined }
          : undefined
      ).claimable
    },
    relayTerminals: (target) =>
      relayTerminalsOnConnect({
        store,
        targetId: target.id,
        censusHost: async () =>
          censusSshHostRelaysBeforeSession(
            await requireManagedLanydInfrastructure().connectionManager.connect(target),
            target.id
          )
      }),
    deploy: (target) =>
      createManagedLanydEnvironment(userDataPath, {
        name: target.lanydProvisioning?.name ?? managedLanydServerName(target),
        sshTargetId: target.id
      }),
    convert: async (target, hostProof) => {
      // COMPAT(legacy-relay-bridge): find the panes old relays still run before the tabs remount.
      if (hostProof?.bridged) {
        await startLegacyRelayBridge(target.id)
      }
      const converted = await convertSshTargetToManagedLanyd(userDataPath, {
        sshTargetId: target.id,
        name: managedLanydServerName(target),
        // The connect's own census already answered; a conversion before any session reuses it.
        censusHost: (host) =>
          hostProof ? Promise.resolve(hostProof) : censusHostRelayTerminalsFor(host)(),
        isBridgedPaneLease: isBridgeableLease,
        // Releasing the direct session here would cancel the connect that requested conversion.
        destinationFor: lanydMigrationDestinationFor,
        serverRepositoriesFor: lanydServerRepositoriesFor,
        serverFolderCatalogFor: lanydServerFolderCatalogFor,
        serverAutomationEnablerFor: lanydServerAutomationEnablerFor
      })
      // A quiet retry's refusal is not the user's attempt, so it keeps their consent.
      const quiet = connectInFlight.get(target.id)?.quiet?.active === true
      if (converted.outcome === 'converted' || (converted.outcome === 'refused' && !quiet)) {
        // Move-anyway consent covers one attempt; retain it on failure so held-fence verification can resume.
        registry.updateTarget(target.id, { managedServerLeaveBehind: undefined })
      }
      return converted
    },
    abandonDeploy: async (target) => {
      const environmentId =
        getManagedLanydFenceEnvironmentId(target) ??
        getManagedLanydFenceEnvironmentId(registry.getTarget(target.id))
      if (environmentId && !(await isRegistered(environmentId))) {
        claims.release(target.id, environmentId)
        await claims.flush()
      }
    },
    hasUnfinishedConversion: (target) => {
      const head = findLanydMigrationSourceCutoverForTarget(userDataPath, target.id)
      return (
        head !== null &&
        !head.supersedesMigrationId &&
        (head.phase === 'source-fenced' || head.phase === 'destination-staged')
      )
    },
    abandonConversion: async (target) => {
      await abandonLanydConversion({
        userDataPath,
        store,
        claims,
        targetId: target.id,
        destinationFor: lanydMigrationDestinationFor
      })
    },
    isFencedBeforeStaging: (target) =>
      findLanydMigrationSourceCutoverForTarget(userDataPath, target.id)?.phase === 'source-fenced',
    releaseUnreachableSetup: (target) =>
      releaseUnreachableLanydSetup({ userDataPath, claims, targetId: target.id }),
    // Read at report time: a deploy or conversion learns the platform while the decision runs.
    report: (target, event) =>
      trackSshHostServerEvent(
        event,
        knownSshHostPlatform(target.id),
        knownLanydTunnelTransport(target.id)
      ),
    progress: (target, phase) => {
      // Cancelled decisions keep running; their progress must not revive connection status.
      const attempt = connectInFlight.get(target.id)
      if (!attempt || attempt.quiet?.active) {
        return
      }
      setSshHostServerStatus(target.id, { kind: 'setting-up', phase })
      broadcastSshState(target.id, {
        targetId: target.id,
        status: 'connecting',
        error: null,
        reconnectAttempt: 0
      })
    }
  }
}
