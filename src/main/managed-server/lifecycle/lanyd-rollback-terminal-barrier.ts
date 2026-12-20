// Pre-stop census can go stale; only fenced idle-daemon retirement proves snapshot replacement safe.
import {
  readRemoteLanydManagedStopTarget,
  type LanydManagedStopTarget
} from './lanyd-managed-remote-stop'
import { settleLanydDecommissionStop } from './lanyd-decommission-stop'
import type { LanydSlotOptions } from '../activation/lanyd-recovery-slot'
import type { LanydManagedStopRequest } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'

type LanydRollbackBarrier =
  | { state: 'retired' }
  | { state: 'withdrawn'; reason: string }
  /** Stop underway or unconfirmed; retain the fence. */
  | { state: 'unsettled'; reason: string }
  /** Exit without proof of idle terminals requires restarting the incumbent. */
  | { state: 'unproven'; reason: string }

export async function readLanydRollbackBarrierTarget(
  options: LanydSlotOptions,
  version: string
): Promise<LanydManagedStopTarget> {
  const target = await readRemoteLanydManagedStopTarget(options, version)
  return target.state === 'ready'
    ? target
    : {
        ...target,
        code: 'lanyd_rollback_terminal_barrier_unavailable',
        reason:
          `${target.reason} A rollback needs lanyd to prove no terminal runs at its stop; ` +
          'nothing was changed.'
      }
}

export async function stopIncumbentBehindTerminalBarrier(
  options: LanydSlotOptions,
  request: LanydManagedStopRequest,
  stillFenced: () => boolean
): Promise<LanydRollbackBarrier> {
  const settlement = await settleLanydDecommissionStop(options, request, stillFenced)
  if (settlement.state === 'withdrawn' || settlement.state === 'unsettled') {
    return { state: settlement.state, reason: settlement.reason }
  }
  if (settlement.retirement === 'retired') {
    return { state: 'retired' }
  }
  return {
    state: 'unproven',
    reason:
      `lanyd ${request.version} stopped, but its terminal daemon reported ` +
      `${settlement.retirement} work at the stop, so the older snapshot was not restored.`
  }
}

type LanydRollbackBarrierRefusal = {
  outcome: 'refused' | 'failed'
  code: string
  reason: string
  retainFence: boolean
  restartIncumbent: boolean
}

/** Only retired daemons permit replacing current state with an older snapshot. */
export function rollbackBarrierRefusal(
  barrier: LanydRollbackBarrier
): LanydRollbackBarrierRefusal | null {
  switch (barrier.state) {
    case 'retired':
      return null
    case 'withdrawn':
      return {
        outcome: 'failed',
        code: 'lanyd_rollback_stop_withdrawn',
        reason: barrier.reason,
        retainFence: false,
        restartIncumbent: false
      }
    case 'unsettled':
      return {
        outcome: 'failed',
        code: 'lanyd_rollback_stop_incomplete',
        reason: `${barrier.reason} Nothing was restored.`,
        retainFence: true,
        restartIncumbent: false
      }
    case 'unproven':
      return {
        outcome: 'refused',
        code: 'lanyd_rollback_terminals_at_stop',
        reason: barrier.reason,
        retainFence: false,
        restartIncumbent: true
      }
  }
}
