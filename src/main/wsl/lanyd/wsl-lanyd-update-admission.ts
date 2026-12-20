/** Reuse SSH update admission: keep newer, rolled-back or launch-rejected incumbents serving; fenced activation replans before committing. */
import {
  LANYD_HOST_NEWER_DEFERRAL_CODE,
  LANYD_UPDATE_WSL_MOVE_RUNNING_CODE,
  type WslHostDeferredUpdate,
  type WslHostPastLiveTerminals
} from '../../../shared/remote-runtime/wsl-hosts/wsl-host-types'
import { refuseLanydHostDowngrade } from '../../managed-server/activation/lanyd-host-version-admission'
import type { ServeReadiness } from '../../server/serve-readiness'
import type { LanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record'
import { readLanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record-store'
import { readLanydActivationTransaction } from '../../managed-server/activation/lanyd-activation-transaction-store'
import { isWaitingLanydUpdateDeferral } from '../../managed-server/lifecycle/lanyd-managed-auto-update'
import {
  managedLanydUpdateForce,
  lanydUpdateSkipRefusal,
  planLanydUpdateForIntent,
  type ManagedLanydAutoUpdatePlan,
  type LanydUpdateIntent
} from '../../managed-server/lifecycle/lanyd-managed-update-decision'
import {
  lanydUpdateFailureThisLaunch,
  recordLanydUpdateFailedThisLaunch,
  type LanydUpdateFailure,
  type LanydUpdateFailureHost
} from '../../managed-server/lifecycle/lanyd-managed-update-failure-memory'
import { LANYD_ACTIVATION_POLICY_REFUSED_CODE } from '../../managed-server/activation/lanyd-installed-activation'
import {
  lanydSlotDir,
  slotProvenStopped,
  type LanydSlotOptions
} from '../../managed-server/activation/lanyd-recovery-slot'
import { adoptRunningLanydVersion } from '../../managed-server/activation/lanyd-running-version-adoption'
import type { WslLanydLaunch } from './wsl-lanyd-launch-contract'
import type { LanydUpdateForce } from '../../managed-server/activation/lanyd-update-plan'
import {
  isForceableLanydDeferral,
  managedLanydDeployPolicy
} from '../../managed-server/lifecycle/lanyd-managed-runtime-context'
import type { LanydTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'

type WslLanydReadyLaunch = Extract<WslLanydLaunch, { outcome: 'ready' }>

export type WslLanydUpdateAdmission =
  | {
      action: 'serve'
      version: string
      readiness: ServeReadiness
      deferredUpdate: WslHostDeferredUpdate | null
    }
  /** Another run holds the host fence; a later connect adopts or deploys. */
  | { action: 'defer'; deferredUpdate: WslHostDeferredUpdate }
  /** Deploy this app's build on this record. */
  | { action: 'deploy'; record: LanydActivationRecord }

export async function admitWslLanydUpdate(args: {
  slot: LanydSlotOptions
  record: LanydActivationRecord
  candidateVersion: string
  appVersion: string
  host: LanydUpdateFailureHost
  intent: LanydUpdateIntent
  /** A project move to this distro runs here: a redeploy would cut it off, even when forced. */
  moveRunning?: boolean
}): Promise<WslLanydUpdateAdmission> {
  const { record, candidateVersion, appVersion } = args
  const incumbent = record.active
  if (!incumbent) {
    return { action: 'deploy', record }
  }
  const failure = lanydUpdateFailureThisLaunch(args.host)
  const plan = planLanydUpdateForIntent(args.intent, {
    record,
    candidateVersion,
    appVersion,
    failedBefore: failure !== null
  })
  const heldForMove = args.moveRunning === true && plan.action === 'update'
  if (!heldForMove && (plan.action !== 'skip' || plan.reason === 'current')) {
    return { action: 'deploy', record }
  }
  const adopted = await adoptRunningLanydVersion(args.slot, record, candidateVersion).catch(
    async (error: unknown) => {
      // An incumbent proven dead and unable to start has nothing to keep serving; deploy re-plans (#52171).
      const dir = (version: string): string => lanydSlotDir(args.slot, version)
      const stopped = await slotProvenStopped(args.slot, dir(incumbent), [
        dir(candidateVersion)
      ]).catch(() => false)
      if (!stopped) {
        throw error
      }
      return null
    }
  )
  if (!adopted) {
    // Nothing active any more: deploy on the record the wake read; its fenced admission re-plans.
    return { action: 'deploy', record: await readLanydActivationRecord(args.slot) }
  }
  if ('outcome' in adopted) {
    const { candidateVersion: version, code, reason, forceable } = adopted
    return {
      action: 'defer',
      deferredUpdate: { candidateVersion: version, code, reason, forceable: forceable === true }
    }
  }
  return {
    action: 'serve',
    version: adopted.version,
    readiness: adopted.readiness,
    deferredUpdate:
      adopted.version === candidateVersion
        ? null
        : heldForMove
          ? {
              candidateVersion,
              code: LANYD_UPDATE_WSL_MOVE_RUNNING_CODE,
              reason:
                'A project is moving to this WSL host; its server updates once the move finishes.',
              forceable: false
            }
          : skippedUpdateHint(plan, failure, record, candidateVersion, appVersion)
  }
}

/** The launch an admission ends in, or the record to deploy on. */
export async function admitWslLanydLaunch(
  args: Parameters<typeof admitWslLanydUpdate>[0],
  distro: string,
  readyLaunch: (serving: {
    fullVersion: string
    readiness: ServeReadiness
  }) => Promise<WslLanydReadyLaunch>
): Promise<WslLanydLaunch | LanydActivationRecord> {
  const admission = await admitWslLanydUpdate(args)
  if (admission.action === 'deploy') {
    return admission.record
  }
  if (admission.action === 'defer') {
    return { outcome: 'deferred', distro, ...admission.deferredUpdate }
  }
  const ready = await readyLaunch({
    fullVersion: admission.version,
    readiness: admission.readiness
  })
  return admission.deferredUpdate ? { ...ready, deferredUpdate: admission.deferredUpdate } : ready
}

/** Offer Update/Force for retriable host deferrals; newer hosts get no hint because Update cannot change that refusal. */
function skippedUpdateHint(
  plan: ManagedLanydAutoUpdatePlan,
  failure: LanydUpdateFailure | null,
  record: LanydActivationRecord,
  candidateVersion: string,
  appVersion: string
): WslHostDeferredUpdate | null {
  if (plan.action !== 'skip') {
    return null
  }
  if (plan.reason === 'failed-before' && failure) {
    return { candidateVersion, ...failure, forceable: true }
  }
  const refusal =
    plan.reason === 'rolled-back'
      ? lanydUpdateSkipRefusal(plan, record, candidateVersion, appVersion)
      : null
  return refusal
    ? {
        candidateVersion,
        code: LANYD_ACTIVATION_POLICY_REFUSED_CODE,
        reason: refusal,
        forceable: true
      }
    : null
}

/** Do not retry rejected/thrown incumbent updates this launch, matching SSH. Waits/policy refusals never attempted activation and record no failure. */
export function recordWslLanydUpdateFailure(
  host: LanydUpdateFailureHost,
  incumbentVersion: string | null,
  failure: LanydUpdateFailure | null
): void {
  if (incumbentVersion && failure) {
    recordLanydUpdateFailedThisLaunch(host, failure)
  }
}

export function wslLanydDeferralFailure(deployed: {
  code: string
  reason: string
}): LanydUpdateFailure | null {
  return isWaitingLanydUpdateDeferral(deployed.code) ||
    deployed.code === LANYD_ACTIVATION_POLICY_REFUSED_CODE
    ? null
    : { code: deployed.code, reason: deployed.reason }
}

/** A policy refusal over a host a newer Lany Agent runs gets its own code: an Update cannot pass it. */
export async function wslLanydDeferralCode(
  slot: LanydSlotOptions,
  deployed: { code: string; fullVersion: string },
  appVersion: string
): Promise<string> {
  if (deployed.code !== LANYD_ACTIVATION_POLICY_REFUSED_CODE) {
    return deployed.code
  }
  const record = await readLanydActivationRecord(slot).catch(() => null)
  return record && refuseLanydHostDowngrade(record, deployed.fullVersion, appVersion)
    ? LANYD_HOST_NEWER_DEFERRAL_CODE
    : deployed.code
}

/** The record only once the incumbent is back and no journal awaits recovery; else null. */
export async function readRestoredWslLanydRecord(
  slot: LanydSlotOptions,
  incumbent: string
): Promise<LanydActivationRecord | null> {
  // Unreadable transaction state proves no restoration; preserve the rejection.
  if (await readLanydActivationTransaction(slot).catch(() => true)) {
    return null
  }
  const record = await readLanydActivationRecord(slot).catch(() => null)
  return record?.active === incumbent ? record : null
}

/**
 * Passing live terminals stays an Update (its admission keeps refusing a newer Lany Agent's host) and
 * passes only a counted census; only a confirmed Update anyway passes an uncounted one, and plain
 * Force defers that back to the confirm.
 */
export function wslLanydDeployForce(
  intent: LanydUpdateIntent,
  pastLiveTerminals: WslHostPastLiveTerminals | undefined
): LanydUpdateForce | undefined {
  if (pastLiveTerminals) {
    return managedLanydUpdateForce({ pastLiveTerminals })
  }
  return intent === 'force' ? 'live-terminals' : undefined
}

/** SSH's deploy policy for this intent, with the force passing live terminals implies. */
export function wslLanydDeployPolicy(
  ...[context, appVersion, intent, pastLiveTerminals]: Parameters<typeof managedLanydDeployPolicy>
): ReturnType<typeof managedLanydDeployPolicy> & { force: LanydUpdateForce | undefined } {
  return {
    ...managedLanydDeployPolicy(context, appVersion, intent, pastLiveTerminals),
    force: wslLanydDeployForce(intent, pastLiveTerminals)
  }
}

/** A deferred deploy as the host row shows it, with whether its census counted no chats. */
export async function wslLanydDeferredUpdate(
  slot: LanydSlotOptions,
  deployed: { code: string; reason: string; fullVersion: string; forceable?: true },
  appVersion: string,
  incumbent: { version: string | null; census: LanydTerminalCensus | undefined }
): Promise<WslHostDeferredUpdate> {
  return {
    candidateVersion: deployed.fullVersion,
    code: await wslLanydDeferralCode(slot, deployed, appVersion),
    reason: deployed.reason,
    incumbentVersion: incumbent.version,
    forceable:
      isForceableLanydDeferral(deployed) || deployed.code === LANYD_ACTIVATION_POLICY_REFUSED_CODE,
    // Only a counted zero lets passing live terminals proceed; older servers report no chat count.
    ...(incumbent.census?.chatSessions === 0 ? { countedNoChats: true as const } : {}),
    ...(incumbent.census?.incumbentStopped ? { incumbentStopped: true as const } : {})
  }
}
