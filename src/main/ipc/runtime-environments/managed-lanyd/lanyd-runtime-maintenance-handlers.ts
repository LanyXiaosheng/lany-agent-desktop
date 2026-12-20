import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import { registerManagedServerActions } from '../../../runtime/hosts/management/managed-server-actions-registry'
import {
  createManagedLanydActions,
  reclaimManagedLanydStaleLock,
  restartManagedLanyd,
  type ManagedLanydActionOptions
} from './managed-lanyd-actions'
import { requiredString } from './lanyd-runtime-lifecycle-handlers'

export function registerLanydRuntimeMaintenanceHandlers(
  options: ManagedLanydActionOptions,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  const actions = createManagedLanydActions(options)
  // CLI runtime RPC uses these same managedServer actions.
  registerManagedServerActions(actions)
  ipc.handle(
    'runtimeEnvironments:updateLanyd',
    async (
      _event,
      args: {
        selector: string
        force?: boolean
        pastLiveTerminals?: { incumbentVersion?: unknown; uncounted?: unknown }
      }
    ) => {
      const incumbentVersion = args?.pastLiveTerminals?.incumbentVersion
      const pastLiveTerminals =
        args?.pastLiveTerminals &&
        (typeof incumbentVersion === 'string' || incumbentVersion === null)
          ? {
              incumbentVersion,
              ...(args.pastLiveTerminals.uncounted === true ? { uncounted: true as const } : {})
            }
          : undefined
      return actions.update(
        requiredString(args?.selector, 'Server'),
        args?.force === true,
        pastLiveTerminals
      )
    }
  )
  ipc.handle('runtimeEnvironments:rollbackLanyd', async (_event, args: { selector: string }) =>
    actions.rollback(requiredString(args?.selector, 'Server'))
  )
  ipc.handle(
    'runtimeEnvironments:recoverLanyd',
    async (_event, args: { selector: string; acceptChangedState?: boolean }) =>
      actions.recover(requiredString(args?.selector, 'Server'), args?.acceptChangedState === true)
  )
  ipc.handle('runtimeEnvironments:restartLanyd', async (_event, args: { selector: string }) =>
    restartManagedLanyd(options, requiredString(args?.selector, 'Server'))
  )
  ipc.handle(
    'runtimeEnvironments:reclaimLanydStaleLock',
    async (_event, args: { selector: string; yes?: boolean; expectNonce?: string }) =>
      reclaimManagedLanydStaleLock(
        options,
        requiredString(args?.selector, 'Server'),
        // A confirmation without the checked record's nonce could clear a lock written since.
        args?.yes === true
          ? { yes: true, expectNonce: requiredString(args.expectNonce, 'The checked lock') }
          : { yes: false }
      )
  )
  ipc.handle('runtimeEnvironments:stopLanyd', async (_event, args: { selector: string }) =>
    actions.stop(requiredString(args?.selector, 'Server'))
  )
  ipc.handle('runtimeEnvironments:cancelLanydStop', async (_event, args: { selector: string }) =>
    actions.cancelStop(requiredString(args?.selector, 'Server'))
  )
  ipc.handle('runtimeEnvironments:forgetLanyd', async (_event, args: { selector: string }) =>
    actions.forget(requiredString(args?.selector, 'Server'))
  )
}
