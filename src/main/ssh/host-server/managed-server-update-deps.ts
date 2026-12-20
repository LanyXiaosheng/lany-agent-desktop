import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import type { ManagedServerUpdateDeps } from './managed-server-update-check'
import { requireManagedLanydTargetStore } from '../../managed-server/lifecycle/lanyd-managed-runtime-context'
import {
  lanydUpdateFailedThisLaunch,
  recordLanydUpdateFailedThisLaunch
} from '../../managed-server/lifecycle/lanyd-managed-update-failure-memory'

export function managedServerUpdateDeps(userDataPath: string): ManagedServerUpdateDeps {
  const registry = requireManagedLanydTargetStore()
  const appVersion = getAppEnvironment().getVersion()
  return {
    // Only managed lanyd hosts update; keep the deploy/install stack out of eager main.
    autoUpdate: async (environmentId, options) => {
      const { autoUpdateManagedLanydEnvironment } =
        await import('../../managed-server/lifecycle/lanyd-managed-auto-update')
      return await autoUpdateManagedLanydEnvironment(userDataPath, {
        environmentId,
        appVersion,
        ...options
      })
    },
    // Re-read the store: caller snapshots may predate an overlapping check's failure.
    recordedUpdateFailure: (target) => {
      const failure = (registry.getTarget(target.id) ?? target).managedServerUpdateFailure
      return failure?.appVersion === appVersion ? failure.reason : null
    },
    // Only attempted failures suppress retry; keep launch-only state out of peer-published SshTarget.
    failedThisLaunch: (target) => lanydUpdateFailedThisLaunch({ kind: 'ssh', id: target.id }),
    recordUpdateFailure: (target, reason) => {
      recordLanydUpdateFailedThisLaunch(
        { kind: 'ssh', id: target.id },
        { code: 'lanyd_update_failed', reason }
      )
      registry.updateTarget(target.id, { managedServerUpdateFailure: { reason, appVersion } })
    },
    clearUpdateFailure: (target) => {
      registry.updateTarget(target.id, { managedServerUpdateFailure: undefined })
    }
  }
}
