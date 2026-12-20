import { ipcMain } from 'electron'
/** IPC for a host an older build changed after conversion: move its newer projects, or keep the server's. */
import type { IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import type {
  LanydDeltaMovePreview,
  LanydDeltaMoveResult
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { listEnvironments } from '../../../../shared/remote-runtime/host-store/runtime-environment-store'
import { requireManagedLanydInfrastructure } from '../../../managed-server/lifecycle/lanyd-managed-runtime-context'
import { ensureLanydManagedTunnel } from '../../../managed-server/lifecycle/lanyd-managed-tunnel'
import {
  keepLanydServerVersion,
  runLanydDeltaMove
} from '../../../managed-server/migration/cutover/lanyd-migration-delta-move'
import { planLanydDeltaMove } from '../../../managed-server/migration/cutover/lanyd-migration-delta-plan'
import { censusHostRelayTerminalsFor } from '../../../ssh/legacy-relay/endpoints/ssh-host-relay-census-for-target'
import {
  lanydMigrationDestinationFor,
  lanydServerAutomationEnablerFor
} from '../../../managed-server/lifecycle/lanyd-runtime-conversion-wiring'
import { enableMovedLanydAutomationsForTarget } from '../../../persistence/migrating-lanyd-catalog/retained-source/lanyd-migration-moved-automations'
import { requiredString } from './lanyd-runtime-lifecycle-handlers'
import { publishResolvedChangedHostStatus } from './runtime-environment-managed-tunnel'
import { runTargetLifecycle } from '../../ssh/ssh-target-lifecycle-queue'

export function registerLanydDeltaMoveHandlers(
  getUserDataPath: () => string,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle(
    'runtimeEnvironments:previewLanydDeltaMove',
    (_event, args: { sshTargetId: string }): LanydDeltaMovePreview => {
      const { store, target } = requireChangedHost(args)
      const plan = planLanydDeltaMove(getUserDataPath(), store, target)
      const { sshTargetId, environmentId, added, notReflected, blockers } = plan
      return { sshTargetId, environmentId, added, notReflected, blockers }
    }
  )
  ipc.handle(
    'runtimeEnvironments:moveLanydDelta',
    async (_event, args: { sshTargetId: string }): Promise<LanydDeltaMoveResult> => {
      const userDataPath = getUserDataPath()
      const { store, claims, target } = requireChangedHost(args)
      const environment = (await listEnvironments(userDataPath)).find(
        (entry) => entry.id === target.lanydFence?.environmentId
      )
      if (!environment) {
        throw new Error('This host’s Lany Agent server is no longer registered.')
      }
      const result = await runLanydDeltaMove({
        userDataPath,
        store,
        claims,
        target,
        environment,
        connectDestination: async () =>
          lanydMigrationDestinationFor(
            await ensureLanydManagedTunnel(userDataPath, environment.id)
          ),
        censusHost: censusHostRelayTerminalsFor(target),
        runTargetLifecycle
      })
      if (result.outcome === 'moved') {
        // Tunnel repair may have re-paired the server; read its current credentials.
        const paired = (await listEnvironments(userDataPath)).find(
          (entry) => entry.id === environment.id
        )
        const automationsLeftDisabled = await enableMovedLanydAutomationsForTarget(
          userDataPath,
          target.id,
          lanydServerAutomationEnablerFor(paired ?? environment)
        ).catch((error: unknown) => {
          console.warn('[ssh] Could not re-enable moved automations:', error)
          return 0
        })
        publishResolvedChangedHostStatus(target, environment.id, automationsLeftDisabled)
      }
      return result
    }
  )
  ipc.handle(
    'runtimeEnvironments:keepLanydServerVersion',
    async (_event, args: { sshTargetId: string }): Promise<void> => {
      const { store, claims, target, environmentId } = requireChangedHost(args)
      await runTargetLifecycle(target.id, () =>
        keepLanydServerVersion({ userDataPath: getUserDataPath(), store, claims, target })
      )
      publishResolvedChangedHostStatus(target, environmentId)
    }
  )
}

function requireChangedHost(args: { sshTargetId: string } | undefined) {
  const sshTargetId = requiredString(args?.sshTargetId, 'SSH target')
  const { targetStore, claims } = requireManagedLanydInfrastructure()
  const store = targetStore.getLanydMigrationSource()
  const target = store.getSshTarget(sshTargetId)
  if (!target?.lanydFence?.sourceChangedAt) {
    throw new Error('This SSH host has no changes from an older Lany Agent to resolve.')
  }
  return { store, claims, target, environmentId: target.lanydFence.environmentId }
}
