import { writeLanydActivationRecord } from '../activation/lanyd-activation-record-store'
import type { LanydActivationRecoveryResult } from '../activation/lanyd-activation-recovery'
import type { LanydDecommissionRecoveryPlan } from './lanyd-decommission-transaction'
import { recoverFencedLanydStop, settleLanydDecommissionStop } from './lanyd-decommission-stop'
import {
  lanydLivenessProbeCommand,
  lanydLivenessProvenExited,
  parseLanydLiveness
} from '../install/lanyd-remote-launch'
import { execLanydRemote } from '../install/lanyd-remote-runtime-control'
import {
  ensureLanydSlotServing,
  lanydSlotDir,
  resolveLanydSlotIdentity,
  type LanydSlotOptions
} from '../activation/lanyd-recovery-slot'

/** Only proven exit clears an interrupted decommission journal. */
export async function reconcileLanydDecommission(
  options: LanydSlotOptions,
  plan: LanydDecommissionRecoveryPlan
): Promise<LanydActivationRecoveryResult> {
  if (plan.action === 'keep-serving') {
    const identity = await resolveLanydSlotIdentity(options, plan.version)
    return {
      outcome: 'recovered',
      resolution: 'restored-incumbent',
      activeVersion: plan.version,
      readiness: await ensureLanydSlotServing(options, identity)
    }
  }
  if (plan.action === 'resume-stop') {
    const settlement = await (plan.request.schemaVersion === 2
      ? recoverFencedLanydStop(options, plan.request)
      : settleLanydDecommissionStop(options, plan.request))
    if (settlement.state === 'unsettled') {
      return {
        outcome: 'refused',
        verdict: settlement.verdict,
        code: 'lanyd_recovery_decommission_unsettled',
        reason: settlement.reason
      }
    }
    if (settlement.state === 'withdrawn') {
      return reconcileLanydDecommission(options, {
        action: 'keep-serving',
        version: plan.request.version
      })
    }
    return reconcileLanydDecommission(options, {
      action: 'confirm-decommissioned',
      version: plan.request.version,
      record: plan.record
    })
  }
  // Live or unanswered slots retain the fence; only proven exit permits commit.
  const liveness = parseLanydLiveness(
    await execLanydRemote(
      options,
      lanydLivenessProbeCommand(options.host, lanydSlotDir(options, plan.version))
    )
  )
  if (!lanydLivenessProvenExited(liveness)) {
    return {
      outcome: 'refused',
      verdict: liveness === 'LIVE' ? 'live' : 'unverifiable',
      code: 'lanyd_recovery_decommissioned_slot_not_exited',
      reason: `lanyd ${plan.version} is recorded as stopped but is ${liveness.toLowerCase()}.`
    }
  }
  if (plan.record) {
    await writeLanydActivationRecord(options, plan.record)
  }
  return { outcome: 'recovered', resolution: 'committed', activeVersion: null, readiness: null }
}
