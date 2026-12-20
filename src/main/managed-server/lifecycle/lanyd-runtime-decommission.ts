// Keep claims, tunnels and registration until the host proves server exit.
import type {
  LanydManagedCancelStopResult,
  LanydManagedForgetResult,
  LanydManagedStopResult
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import type { LanydDaemonRetirementVerdict } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import { removeManagedLanydEnvironment } from '../../../shared/remote-runtime/host-store/runtime-environment-managed-lanyd-store'
import { listEnvironments } from '../../../shared/remote-runtime/host-store/runtime-environment-store'
import { findManagedSshTwin } from '../../../shared/remote-runtime/host-catalog/runtime-environment-host-key-match'
import type {
  KnownRuntimeEnvironment,
  LanydSshDeploymentLink
} from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import { recoverInterruptedLanydActivation } from '../activation/lanyd-activation-recovery'
import { withStaleLanydActivationRecoveryLock } from '../activation/lanyd-activation-lock'
import { readLanydActivationTransaction } from '../activation/lanyd-activation-transaction-store'
import { reconcileLanydDecommission } from './lanyd-decommission-recovery'
import { cancelRemoteLanydManagedStop } from './lanyd-managed-remote-stop'
import {
  managedLanydSlot,
  requireManagedLanydInfrastructure,
  resolveLinkedLanydContext
} from './lanyd-managed-runtime-context'
import { closeLanydManagedTunnel, ensureLanydManagedTunnel } from './lanyd-managed-tunnel'
import { clearManagedLanydUpdateDeferral } from './lanyd-managed-update-deferrals'
import { removeLanydMigrationJournalsForDestination } from '../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'
import { decommissionRemoteLanyd } from '../install/lanyd-remote-decommission'
import { withManagedLanydLifecycle } from './lanyd-managed-lifecycle'
import { collectManagedTerminalCensus } from './lanyd-terminal-census-client'
import { RemoteInstallLockBusyError } from '../install/remote-install-lock'

type ManagedLanydStopPolicy = {
  isActiveEnvironment: (environmentId: string) => boolean
  retireLocalState: (environmentId: string) => Promise<void> | void
  /** Runs inside the host's lifecycle, so a Connect queued behind the unlink still wins. */
  releaseHostTransport: (sshTargetId: string) => Promise<void>
}

type Refusal = Extract<LanydManagedStopResult, { outcome: 'refused' }>
type Stopped = { version: string | null; retirement: LanydDaemonRetirementVerdict | null }

function refuse(verdict: Refusal['verdict'], code: string, reason: string): Refusal {
  return { outcome: 'refused', verdict, code, reason }
}

export async function stopManagedLanydEnvironment(
  userDataPath: string,
  args: { selector: string; signal?: AbortSignal },
  policy: ManagedLanydStopPolicy
): Promise<LanydManagedStopResult> {
  return await withManagedLanydLifecycle(userDataPath, args.selector, async (managed) => {
    const { environment, deployment } = managed
    if (policy.isActiveEnvironment(environment.id)) {
      return refuse(
        'live',
        'lanyd_stop_active_environment',
        'This server is the default host for new projects. Make another host the default in Remote Lany Agent servers settings before stopping it.'
      )
    }
    const stopped = await stopRemote(userDataPath, environment, deployment, args.signal)
    if ('outcome' in stopped) {
      return stopped
    }
    await unlinkEnvironmentLocally(userDataPath, environment, deployment, policy)
    return {
      outcome: 'unlinked',
      verdict: 'exited',
      environmentId: environment.id,
      sshTargetId: deployment.sshTargetId,
      stoppedVersion: stopped.version,
      retirement: stopped.retirement
    }
  })
}

/** Forget local state without assuming host exit; later connects may relink a still-running server. */
export async function forgetManagedLanydEnvironment(
  userDataPath: string,
  args: { selector: string },
  policy: ManagedLanydStopPolicy
): Promise<LanydManagedForgetResult> {
  return await withManagedLanydLifecycle(userDataPath, args.selector, (managed) =>
    forgetLinkedEnvironment(userDataPath, managed, policy)
  )
}

/** Forget one of two saved entries for one managed server; the other keeps managing it, so the host is not contacted. */
export async function forgetRedundantManagedLanydEnvironment(
  userDataPath: string,
  args: { selector: string },
  policy: ManagedLanydStopPolicy
): Promise<LanydManagedForgetResult> {
  return await withManagedLanydLifecycle(userDataPath, args.selector, async (managed) => {
    // Checked in the queue and unlinked in the same tick, so two Removes cannot each count the other as the twin.
    if (!findManagedSshTwin(await listEnvironments(userDataPath), managed.environment)) {
      return refuse(
        'live',
        'lanyd_forget_no_managed_twin',
        'No other saved entry manages this server anymore, so removing this one would leave it unmanaged. Stop it instead.'
      )
    }
    return forgetLinkedEnvironment(userDataPath, managed, policy)
  })
}

async function forgetLinkedEnvironment(
  userDataPath: string,
  {
    environment,
    deployment
  }: { environment: KnownRuntimeEnvironment; deployment: LanydSshDeploymentLink },
  policy: ManagedLanydStopPolicy
): Promise<LanydManagedForgetResult> {
  if (policy.isActiveEnvironment(environment.id)) {
    return refuse(
      'live',
      'lanyd_forget_active_environment',
      'This server is the default host for new projects. Make another host the default in Remote Lany Agent servers settings before forgetting it.'
    )
  }
  await unlinkEnvironmentLocally(userDataPath, environment, deployment, policy)
  return {
    outcome: 'forgotten',
    verdict: 'unverifiable',
    environmentId: environment.id,
    sshTargetId: deployment.sshTargetId
  }
}

async function stopRemote(
  userDataPath: string,
  environment: KnownRuntimeEnvironment,
  deployment: LanydSshDeploymentLink,
  signal?: AbortSignal,
  retried = false
): Promise<Stopped | Refusal> {
  const context = await resolveLinkedLanydContext(environment, deployment, signal)
  const slot = managedLanydSlot(context, deployment.remotePort, signal)
  const transaction = await readLanydActivationTransaction(slot)
  if (transaction?.operation === 'decommission') {
    // Resume the exact interrupted stop from its journal.
    const recovered = await recoverInterruptedLanydActivation(slot)
    if (recovered.outcome === 'recovered' && recovered.activeVersion === null) {
      return { version: transaction.activeVersion, retirement: null }
    }
    if (recovered.outcome === 'refused') {
      return refuse(recovered.verdict, recovered.code, recovered.reason)
    }
    if (recovered.outcome === 'pending') {
      return refuse('unverifiable', recovered.code, recovered.reason)
    }
    // Another run may settle recovery first; restart from its resulting record.
    if (recovered.outcome === 'none') {
      return retried
        ? refuse(
            'unverifiable',
            'lanyd_stop_journal_changed',
            'Another run on this server changed its stop while this one waited. Refresh and retry.'
          )
        : stopRemote(userDataPath, environment, deployment, signal, true)
    }
    return refuse(
      'live',
      'lanyd_stop_withdrawn',
      'The interrupted stop was withdrawn and the server keeps serving. Stop it again.'
    )
  }
  if (transaction) {
    return refuse(
      'unverifiable',
      'lanyd_activation_recovery_required',
      'An earlier update on this server was interrupted. Recover it before stopping.'
    )
  }
  const record = context.activationRecord
  if (!record.active) {
    return { version: null, retirement: null }
  }
  const census = await collectManagedTerminalCensus(userDataPath, environment, record)
  const result = await decommissionRemoteLanyd({
    ...slot,
    record,
    census,
    fencedCensus: (options) =>
      collectManagedTerminalCensus(userDataPath, environment, record, undefined, options)
  })
  if (result.outcome === 'refused') {
    return refuse(result.verdict, result.code, result.reason)
  }
  return { version: result.version, retirement: result.retirement }
}

async function unlinkEnvironmentLocally(
  userDataPath: string,
  environment: KnownRuntimeEnvironment,
  deployment: LanydSshDeploymentLink,
  policy: ManagedLanydStopPolicy
): Promise<void> {
  // Remove registration before releasing claims so crashes leave a resumable hidden target.
  await removeManagedLanydEnvironment(userDataPath, environment.id)
  await policy.retireLocalState(environment.id)
  await closeLanydManagedTunnel(environment.id)
  const { claims } = requireManagedLanydInfrastructure()
  claims.releaseForUserRemoval(deployment.sshTargetId, environment.id)
  clearManagedLanydUpdateDeferral(environment.id)
  await claims.flush()
  // Clear journals after the fence; stale leftovers are recoverable on later conversion.
  removeLanydMigrationJournalsForDestination(userDataPath, deployment.sshTargetId, environment.id)
  // No server serves the host now, and an unserved host never stays connected.
  await policy.releaseHostTransport(deployment.sshTargetId)
}

export async function cancelManagedLanydStop(
  userDataPath: string,
  args: { selector: string; signal?: AbortSignal }
): Promise<LanydManagedCancelStopResult> {
  return await withManagedLanydLifecycle(userDataPath, args.selector, async (managed) => {
    const { environment, deployment } = managed
    const context = await resolveLinkedLanydContext(environment, deployment, args.signal)
    const slot = managedLanydSlot(context, deployment.remotePort, args.signal)
    let result: LanydManagedCancelStopResult
    try {
      result = await withStaleLanydActivationRecoveryLock(slot, async (lock) => {
        const transaction = await readLanydActivationTransaction(slot)
        if (transaction?.operation !== 'decommission') {
          if (transaction) {
            lock.retain()
          }
          return { outcome: 'none' }
        }
        if (transaction.phase === 'process-exited') {
          lock.retain()
          return { outcome: 'already-stopped' }
        }
        if (transaction.request) {
          const cancellation = await cancelRemoteLanydManagedStop(slot, transaction.request)
          if (cancellation.outcome !== 'canceled') {
            lock.retain()
            return {
              outcome: 'refused',
              verdict: 'live',
              code: 'lanyd_stop_already_dispatched',
              reason: 'lanyd already acted on the stop and is shutting down; it cannot be canceled.'
            }
          }
        }
        const kept = await reconcileLanydDecommission(slot, {
          action: 'keep-serving',
          version: transaction.activeVersion
        })
        if (kept.outcome !== 'recovered' || !kept.activeVersion) {
          lock.retain()
          return {
            outcome: 'refused',
            verdict: 'unverifiable',
            code: 'lanyd_stop_cancel_unverifiable',
            reason: 'The stop was withdrawn but the server could not be shown to be serving.'
          }
        }
        return { outcome: 'canceled', activeVersion: kept.activeVersion }
      })
    } catch (error) {
      if (error instanceof RemoteInstallLockBusyError) {
        return {
          outcome: 'refused',
          verdict: 'unverifiable',
          code: 'lanyd_stop_still_running',
          reason: 'A stop on this server may still be running. Retry after it settles.'
        }
      }
      throw error
    }
    if (result.outcome === 'canceled') {
      await ensureLanydManagedTunnel(userDataPath, environment.id)
    }
    return result
  })
}
