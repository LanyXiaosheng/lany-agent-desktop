import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../../lazy-ipc-handle-group'
import type {
  LanydManagedConversionResult,
  LanydManagedPendingMigrationRow
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { listPendingManagedLanydMigrations } from '../../../managed-server/lifecycle/lanyd-managed-migration-status'
import { convertSshTargetToManagedLanyd } from '../../../managed-server/lifecycle/lanyd-runtime-conversion'
import { conversionCollaborators } from '../../../managed-server/lifecycle/lanyd-runtime-conversion-wiring'
import { requiredString } from './lanyd-runtime-lifecycle-handlers'

export function registerLanydRuntimeConversionHandlers(
  getUserDataPath: () => string,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle(
    'runtimeEnvironments:convertSshHostToManagedLanyd',
    (
      _event,
      args: { sshTargetId: string; name: string }
    ): Promise<LanydManagedConversionResult> => {
      return convertSshTargetToManagedLanyd(getUserDataPath(), {
        sshTargetId: requiredString(args?.sshTargetId, 'SSH target'),
        name: requiredString(args?.name, 'Server name'),
        ...conversionCollaborators()
      })
    }
  )
  ipc.handle(
    'runtimeEnvironments:listPendingLanydMigrations',
    (): LanydManagedPendingMigrationRow[] => listPendingManagedLanydMigrations(getUserDataPath())
  )
}
