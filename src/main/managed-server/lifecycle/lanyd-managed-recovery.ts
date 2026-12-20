import { redactRuntimeEnvironment } from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import type { LanydManagedRecoveryResult } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { recoverInterruptedLanydActivation } from '../activation/lanyd-activation-recovery'
import { managedLanydSlot, resolveLinkedLanydContext } from './lanyd-managed-runtime-context'

import { refreshMaintainedLanydPairing } from './lanyd-maintenance-pairing-refresh'
import type { LifecycleArgs } from './lanyd-managed-lifecycle'
import { withManagedLanydLifecycle, followLaunchedServerPort } from './lanyd-managed-lifecycle'

export async function recoverManagedLanydEnvironment(
  userDataPath: string,
  args: LifecycleArgs & { acceptChangedState?: boolean }
): Promise<LanydManagedRecoveryResult> {
  return await withManagedLanydLifecycle(
    userDataPath,
    args.selector,
    async ({ environment, deployment }) => {
      const context = await resolveLinkedLanydContext(environment, deployment, args.signal)
      const result = await recoverInterruptedLanydActivation({
        ...managedLanydSlot(context, deployment.remotePort, args.signal),
        acceptChangedState: args.acceptChangedState === true
      })
      if (result.outcome !== 'recovered') {
        return result
      }
      const updated = result.readiness
        ? await refreshMaintainedLanydPairing(userDataPath, environment.id, result.readiness)
        : environment
      if (result.activeVersion) {
        await followLaunchedServerPort(userDataPath, environment.id)
      }
      return {
        outcome: 'recovered',
        resolution: result.resolution,
        activeVersion: result.activeVersion,
        environment: redactRuntimeEnvironment(updated)
      }
    }
  )
}
