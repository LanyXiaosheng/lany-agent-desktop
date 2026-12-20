import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { redactRuntimeEnvironment } from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import type {
  LanydManagedDeployResult,
  LanydManagedPastLiveTerminals
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'

import { materializeLanydArtifact } from '../../lanyd/artifact-slots/lanyd-artifact-materializer'
import { holdWslForSshUpgrade } from '../../wsl/execution/wsl-ssh-upgrade-hold'
import { wakeAlreadyActiveLanyd } from './lanyd-already-active-wake'
import {
  clearManagedLanydUpdateDeferral,
  recordManagedLanydUpdateDeferral
} from './lanyd-managed-update-deferrals'

import {
  isForceableLanydDeferral,
  managedLanydSlot,
  probeManagedLanydReadiness,
  resolveLinkedLanydContext
} from './lanyd-managed-runtime-context'

import type { requireManagedLanydEnvironment } from './lanyd-managed-runtime-context'

import type { LanydRemoteContext } from '../install/lanyd-remote-context'
import { deployLanyd } from '../install/lanyd-remote-deploy'
import type { LanydDeployOptions } from '../install/lanyd-remote-deploy'
import type { LanydUpdateForce } from '../activation/lanyd-update-plan'
import { LANYD_ACTIVATION_POLICY_REFUSED_CODE } from '../activation/lanyd-installed-activation'
import {
  pruneManagedLanydVersions,
  pruneSupersededLanydCandidates
} from './lanyd-managed-version-gc'

import { clearLanydUpdateFailedThisLaunch } from './lanyd-managed-update-failure-memory'
import {
  admitConfirmedIncumbent,
  admitLanydRecordForIntent,
  managedLanydUpdateForce
} from './lanyd-managed-update-decision'
import { collectManagedTerminalCensus } from './lanyd-terminal-census-client'
import { updateTerminalCounts } from '../activation/lanyd-fenced-stop'
import { refreshMaintainedLanydPairing } from './lanyd-maintenance-pairing-refresh'
import type { LifecycleArgs } from './lanyd-managed-lifecycle'
import { withManagedLanydLifecycle, followLaunchedServerPort } from './lanyd-managed-lifecycle'

export async function updateManagedLanydEnvironment(
  userDataPath: string,
  args: LifecycleArgs & {
    force?: boolean
    pastLiveTerminals?: LanydManagedPastLiveTerminals
    endInProcessTerminals?: boolean
  }
): Promise<LanydManagedDeployResult> {
  const { pastLiveTerminals } = args
  // Update anyway keeps Update's version admission even if a caller also passed force.
  const intent = args.force && !pastLiveTerminals ? 'force' : 'update'
  return await withManagedLanydLifecycle(userDataPath, args.selector, async (managed) => {
    const admitIntent = admitLanydRecordForIntent(intent, getAppEnvironment().getVersion())
    // Checked under the host fence: another desktop may have activated a build since the confirm.
    const admitRecord: NonNullable<LanydDeployOptions['admitRecord']> = pastLiveTerminals
      ? admitConfirmedIncumbent(admitIntent, pastLiveTerminals.incumbentVersion)
      : admitIntent
    // A confirmed uncounted census needs full force, which still requires proof no daemon is running.
    const force = managedLanydUpdateForce(args)
    const result = await runManagedLanydUpdate(
      userDataPath,
      managed,
      await resolveLinkedLanydContext(managed.environment, managed.deployment, args.signal),
      { signal: args.signal, force, admitRecord }
    )
    // A completed manual update clears automatic failure suppression; deferred attempts do not.
    if (result.outcome !== 'deferred') {
      clearLanydUpdateFailedThisLaunch({ kind: 'ssh', id: managed.deployment.sshTargetId })
    }
    return result
  })
}

export async function runManagedLanydUpdate(
  userDataPath: string,
  { environment, deployment }: Awaited<ReturnType<typeof requireManagedLanydEnvironment>>,
  context: LanydRemoteContext,
  args: {
    force?: LanydUpdateForce
    signal?: AbortSignal
    localLanydDir?: string
    admitRecord?: LanydDeployOptions['admitRecord']
  }
): Promise<LanydManagedDeployResult> {
  const { signal } = args
  // Windows can idle out a loopback WSL distro mid-upload; keep it running for this update.
  const hold = await holdWslForSshUpgrade(context, signal)
  try {
    signal?.throwIfAborted()
    const { countFirst, ...recount } = updateTerminalCounts((options) =>
      collectManagedTerminalCensus(
        userDataPath,
        environment,
        context.activationRecord,
        undefined,
        options
      )
    )
    const census = await countFirst()
    const localLanydDir =
      args.localLanydDir ?? (await materializeLanydArtifact(context.serverTarget, { signal }))
    const slot = managedLanydSlot(context, deployment.remotePort, signal)
    const result = await deployLanyd({
      ...slot,
      localLanydDir,
      target: context.serverTarget,
      census,
      ...recount,
      censusRecord: context.activationRecord,
      force: args.force,
      appVersion: getAppEnvironment().getVersion(),
      ...(args.admitRecord ? { admitRecord: args.admitRecord } : {})
    })
    if (result.outcome === 'installed-not-activated') {
      const deferral = {
        outcome: 'deferred' as const,
        candidateVersion: result.fullVersion,
        code: result.code,
        reason: result.reason,
        ...(result.liveTerminals !== undefined ? { liveTerminals: result.liveTerminals } : {}),
        // Force may override policy deferrals, including a newer host build.
        forceable:
          isForceableLanydDeferral(result) || result.code === LANYD_ACTIVATION_POLICY_REFUSED_CODE
      }
      // Policy refusal is final for this host, not a transient update to retry.
      if (result.code !== LANYD_ACTIVATION_POLICY_REFUSED_CODE) {
        recordManagedLanydUpdateDeferral(environment.id, deferral, context.activationRecord)
      }
      await pruneSupersededLanydCandidates(slot, context.serverTarget, result.fullVersion)
      return deferral
    }
    clearManagedLanydUpdateDeferral(environment.id)
    const alreadyActive = result.outcome === 'already-active'
    const managed = { environmentId: environment.id, hostLabel: context.target.label }
    const started = alreadyActive && (await wakeAlreadyActiveLanyd(slot, managed))
    const readiness = await probeManagedLanydReadiness(
      context,
      localLanydDir,
      result.fullVersion,
      signal
    )
    await pruneManagedLanydVersions({
      slot,
      serverTarget: context.serverTarget,
      activeVersion: result.fullVersion,
      readiness
    })
    const updated = await refreshMaintainedLanydPairing(userDataPath, environment.id, readiness)
    if (started || result.outcome !== 'already-active') {
      await followLaunchedServerPort(userDataPath, environment.id)
    }
    return {
      outcome: result.outcome === 'already-active' ? 'already-current' : 'updated',
      environment: redactRuntimeEnvironment(updated),
      activeVersion: result.fullVersion
    }
  } finally {
    hold?.release()
  }
}
