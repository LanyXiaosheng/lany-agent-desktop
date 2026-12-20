// Lost stop answers are unverifiable; only confirmed exit or cancellation releases the fence.
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'
import {
  cancelRemoteLanydManagedStop,
  completeRemoteLanydManagedStop,
  LanydManagedStopDispatchExpiredError
} from './lanyd-managed-remote-stop'
import type { LanydSlotOptions } from '../activation/lanyd-recovery-slot'
import type {
  LanydDaemonRetirementVerdict,
  LanydManagedStopRequest
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import { errorMessage } from '../../../shared/errors/error-message'

type LanydDecommissionStopSettlement =
  | { state: 'exited'; retirement: LanydDaemonRetirementVerdict }
  /** Confirmed cancellation leaves the incumbent serving. */
  | { state: 'withdrawn'; verdict: 'live' | 'unverifiable'; reason: string }
  /** Stop underway or unconfirmed; retain the fence. */
  | { state: 'unsettled'; verdict: 'live' | 'unverifiable'; reason: string }

export async function settleLanydDecommissionStop(
  options: LanydSlotOptions,
  request: LanydManagedStopRequest,
  stillFenced?: () => boolean
): Promise<LanydDecommissionStopSettlement> {
  let verdict: 'live' | 'unverifiable'
  let reason: string
  try {
    const completion = await completeRemoteLanydManagedStop(options, request, stillFenced)
    if (completion.verdict === 'exited') {
      // A completion without a recorded outcome proves exit but not retirement.
      return { state: 'exited', retirement: completion.retirement ?? 'unverifiable' }
    }
    verdict = completion.verdict
    reason = `lanyd ${request.version} did not exit (${completion.verdict}).`
  } catch (error) {
    if (error instanceof LanydManagedStopDispatchExpiredError) {
      return { state: 'withdrawn', verdict: 'unverifiable', reason: error.message }
    }
    if (isUnconfirmedSshCommandTermination(error)) {
      throw error
    }
    verdict = 'unverifiable'
    reason = `The host gave no verifiable stop verdict: ${errorMessage(error)}`
  }
  try {
    const cancellation = await cancelRemoteLanydManagedStop(options, request)
    if (cancellation.outcome === 'canceled') {
      return {
        state: 'withdrawn',
        verdict,
        reason: `${reason} The stop request was withdrawn; lanyd keeps serving.`
      }
    }
    return {
      state: 'unsettled',
      verdict: 'live',
      reason: `${reason} lanyd already acted on the request and is still stopping.`
    }
  } catch (error) {
    if (isUnconfirmedSshCommandTermination(error)) {
      throw error
    }
    return {
      state: 'unsettled',
      verdict: 'unverifiable',
      reason: `${reason} Withdrawing the request gave no verifiable answer: ${errorMessage(error)}`
    }
  }
}

/** Completion can publish. Recovery first arbitrates with the listener over an unclaimed intent. */
export async function recoverFencedLanydStop(
  options: LanydSlotOptions,
  request: LanydManagedStopRequest
): Promise<LanydDecommissionStopSettlement> {
  const cancellation = await cancelRemoteLanydManagedStop(options, request)
  return cancellation.outcome === 'canceled'
    ? { state: 'withdrawn', verdict: 'live', reason: 'The unclaimed stop was withdrawn.' }
    : settleLanydDecommissionStop(options, request)
}
