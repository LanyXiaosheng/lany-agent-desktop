import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import type { LanydManagedRuntimeStatus } from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { createManagedLanydEnvironment } from '../../../managed-server/lifecycle/lanyd-runtime-deployment'
import { getManagedLanydRuntimeStatus } from '../../../managed-server/lifecycle/lanyd-runtime-status'

export function registerLanydRuntimeLifecycleHandlers(
  options: {
    getUserDataPath: () => string
  },
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle(
    'runtimeEnvironments:deployLanyd',
    async (_event, args: { name: string; sshTargetId: string; force?: boolean }) =>
      createManagedLanydEnvironment(options.getUserDataPath(), {
        name: requiredString(args?.name, 'Server name'),
        sshTargetId: requiredString(args?.sshTargetId, 'SSH target'),
        force: args?.force === true
      })
  )
  ipc.handle(
    'runtimeEnvironments:getLanydStatus',
    (
      _event,
      args: { selector: string; terminalCensus?: false }
    ): Promise<LanydManagedRuntimeStatus> =>
      getManagedLanydRuntimeStatus(
        options.getUserDataPath(),
        requiredString(args?.selector, 'Server'),
        undefined,
        args?.terminalCensus === false ? { terminalCensus: false } : {}
      )
  )
}

export function requiredString(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label} is required.`)
  }
  return value.trim()
}
