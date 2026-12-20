import { ipcMain } from 'electron'
import type { Store } from '../../persistence/loading-store/store'
import {
  registerManagedServerActions,
  type ManagedServerActions
} from '../../runtime/hosts/management/managed-server-actions-registry'
import { registerManagedHostAgentHookStatusReader } from '../../runtime/hosts/management/managed-host-agent-hook-status-registry'
import { registerLazyIpcHandleGroup } from '../lazy-ipc-handle-group'
import { clearPublishedManagedServer } from '../ssh/ssh-renderer-broadcast'

export type LazyRuntimeEnvironmentHandlersOptions = {
  store: Store
  getUserDataPath: () => string
  invalidateTransport: (environmentId: string) => Promise<void>
}

function createLazyManagedServerActions(
  options: LazyRuntimeEnvironmentHandlersOptions
): ManagedServerActions {
  let cached: Promise<ManagedServerActions> | null = null
  const load = (): Promise<ManagedServerActions> => {
    if (!cached) {
      cached = Promise.all([
        import('./managed-lanyd/managed-lanyd-actions'),
        import('./managed-lanyd/runtime-environment-managed-tunnel')
      ])
        .then(([{ createManagedLanydActions }, { clearManagedServerNotes }]) =>
          createManagedLanydActions({
            getUserDataPath: options.getUserDataPath,
            getActiveEnvironmentId: () => options.store.getSettings().activeRuntimeEnvironmentId,
            invalidateTransport: options.invalidateTransport,
            clearHostServerStatus: clearPublishedManagedServer,
            clearHostServerNotes: clearManagedServerNotes,
            store: options.store
          })
        )
        .catch((error) => {
          cached = null
          throw error
        })
    }
    return cached
  }
  return {
    status: async (selector, options) => (await load()).status(selector, options),
    update: async (selector, force, pastLiveTerminals, endInProcessTerminals) =>
      (await load()).update(selector, force, pastLiveTerminals, endInProcessTerminals),
    rollback: async (selector) => (await load()).rollback(selector),
    recover: async (selector, acceptChangedState) =>
      (await load()).recover(selector, acceptChangedState),
    stop: async (selector) => (await load()).stop(selector),
    cancelStop: async (selector) => (await load()).cancelStop(selector),
    forget: async (selector) => (await load()).forget(selector),
    forgetRedundant: async (selector) => (await load()).forgetRedundant(selector)
  }
}

export function registerLazyRuntimeEnvironmentHandlers(
  options: LazyRuntimeEnvironmentHandlersOptions
): void {
  const { store, getUserDataPath, invalidateTransport } = options

  registerLazyIpcHandleGroup(
    [
      'runtimeEnvironments:prepareBrowserClientHostPlacement',
      'runtimeEnvironments:browserClientHostViewer'
    ],
    async (ipc) => {
      const { registerRuntimeEnvironmentBrowserClientHostHandler } =
        await import('./browser-hosting/runtime-environment-browser-client-host-handler')
      registerRuntimeEnvironmentBrowserClientHostHandler(
        {
          getUserDataPath,
          getSettings: () => store.getSettings()
        },
        ipc
      )
    }
  )

  ipcMain.removeHandler('runtimeEnvironments:retryConnectionsNow')
  registerLazyIpcHandleGroup(['runtimeEnvironments:retryConnectionsNow'], async (ipc) => {
    const { registerRuntimeEnvironmentRecoveryHandler } =
      await import('./connectivity/runtime-environment-recovery-handler')
    registerRuntimeEnvironmentRecoveryHandler(ipc)
  })

  registerLazyIpcHandleGroup(['runtimeEnvironments:repairFromPairingCode'], async (ipc) => {
    const { registerRuntimeEnvironmentRepairHandler } =
      await import('./pairing/runtime-environment-repair-handler')
    registerRuntimeEnvironmentRepairHandler({ getUserDataPath, invalidateTransport }, ipc)
  })

  registerLazyIpcHandleGroup(
    ['runtimeEnvironments:linkSshAccess', 'runtimeEnvironments:unlinkSshAccess'],
    async (ipc) => {
      const { registerRuntimeSshAccessHandlers } =
        await import('./connectivity/runtime-ssh-access-handlers')
      registerRuntimeSshAccessHandlers({ getUserDataPath, invalidateTransport }, ipc)
    }
  )

  registerLazyIpcHandleGroup(
    ['runtimeEnvironments:deployLanyd', 'runtimeEnvironments:getLanydStatus'],
    async (ipc) => {
      const { registerLanydRuntimeLifecycleHandlers } =
        await import('./managed-lanyd/lanyd-runtime-lifecycle-handlers')
      registerLanydRuntimeLifecycleHandlers({ getUserDataPath }, ipc)
    }
  )

  registerLazyIpcHandleGroup(
    [
      'runtimeEnvironments:convertSshHostToManagedLanyd',
      'runtimeEnvironments:listPendingLanydMigrations'
    ],
    async (ipc) => {
      const { registerLanydRuntimeConversionHandlers } =
        await import('./managed-lanyd/lanyd-runtime-conversion-handlers')
      registerLanydRuntimeConversionHandlers(getUserDataPath, ipc)
    }
  )

  registerLazyIpcHandleGroup(
    [
      'runtimeEnvironments:previewLanydDeltaMove',
      'runtimeEnvironments:moveLanydDelta',
      'runtimeEnvironments:keepLanydServerVersion'
    ],
    async (ipc) => {
      const { registerLanydDeltaMoveHandlers } =
        await import('./managed-lanyd/lanyd-delta-move-handlers')
      registerLanydDeltaMoveHandlers(getUserDataPath, ipc)
    }
  )

  registerLazyIpcHandleGroup(['runtimeEnvironments:allowLanydMoveLeavingBehind'], async (ipc) => {
    const { registerLanydLeaveBehindHandlers } =
      await import('./managed-lanyd/lanyd-leave-behind-handlers')
    registerLanydLeaveBehindHandlers(ipc)
  })

  // CLI runtime RPC uses managedServer actions even before any desktop maintenance IPC fires.
  registerManagedServerActions(createLazyManagedServerActions(options))
  registerManagedHostAgentHookStatusReader(async () => {
    const { readManagedHostAgentHookStatuses } =
      await import('./managed-lanyd/managed-host-agent-hook-status')
    return readManagedHostAgentHookStatuses(getUserDataPath)
  })
  registerLazyIpcHandleGroup(
    [
      'runtimeEnvironments:updateLanyd',
      'runtimeEnvironments:rollbackLanyd',
      'runtimeEnvironments:recoverLanyd',
      'runtimeEnvironments:restartLanyd',
      'runtimeEnvironments:reclaimLanydStaleLock',
      'runtimeEnvironments:stopLanyd',
      'runtimeEnvironments:cancelLanydStop',
      'runtimeEnvironments:forgetLanyd'
    ],
    async (ipc) => {
      const [{ registerLanydRuntimeMaintenanceHandlers }, { clearManagedServerNotes }] =
        await Promise.all([
          import('./managed-lanyd/lanyd-runtime-maintenance-handlers'),
          import('./managed-lanyd/runtime-environment-managed-tunnel')
        ])
      registerLanydRuntimeMaintenanceHandlers(
        {
          getUserDataPath,
          getActiveEnvironmentId: () => store.getSettings().activeRuntimeEnvironmentId,
          invalidateTransport,
          clearHostServerStatus: clearPublishedManagedServer,
          clearHostServerNotes: clearManagedServerNotes,
          store
        },
        ipc
      )
    }
  )
}
