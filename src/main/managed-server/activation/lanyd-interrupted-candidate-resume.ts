/** Resume through the original readiness gate before undoing: the candidate may already serve changed state, and stopping it could require operator consent before anything can serve again. */
import type { ServeReadiness } from '../../server/serve-readiness'
import { withActivatedVersion } from './lanyd-activation-record'
import { writeLanydActivationRecord } from './lanyd-activation-record-store'
import type { LanydActivateTransaction } from './lanyd-activation-transaction'
import { writeLanydActivationTransaction } from './lanyd-activation-transaction-store'
import { withLanydActivationCandidateReady } from './lanyd-activation-transaction-transitions'
import { LanydActiveReadinessError } from './lanyd-active-readiness'
import { lanydLivenessProvenExited } from '../install/lanyd-remote-launch'
import {
  LANYD_RECOVERY_CHANGED_STATE_CODE,
  type LanydManagedRefusal
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import {
  ensureLanydSlotServing,
  lanydSlotDir,
  resolveLanydSlotIdentity,
  slotLiveness
} from './lanyd-recovery-slot'
import type { LanydIncumbentRecoveryOptions } from './lanyd-incumbent-recovery'
import { isLanydLaunchFailure } from './lanyd-launch-failure'

/** Under the held fence, return null (or the candidate's launch failure) for undo; a refusal leaves the host untouched for an operator. */
export async function resumeInterruptedLanydCandidate(
  options: LanydIncumbentRecoveryOptions,
  transaction: LanydActivateTransaction
): Promise<ServeReadiness | LanydManagedRefusal | { launchFailure: Error } | null> {
  const snapshotState = transaction.snapshot.state
  const incumbent = transaction.recordBefore.active
  if (
    transaction.phase !== 'snapshot-captured' ||
    snapshotState === 'pending' ||
    // A serving incumbent holds the port and instance lock; undo keeps it.
    (incumbent !== null &&
      !lanydLivenessProvenExited(await slotLiveness(options, lanydSlotDir(options, incumbent))))
  ) {
    return null
  }
  const candidate = await resolveLanydSlotIdentity(options, transaction.candidateVersion)
  const candidateLiveness = await slotLiveness(options, candidate.remoteDir)
  // Old journals lack candidate app version, so commit would drop downgrade protection; undo a possibly serving candidate only with consent.
  if (transaction.candidateAppVersion === undefined) {
    if (lanydLivenessProvenExited(candidateLiveness) || options.acceptChangedState) {
      return null
    }
    if (candidateLiveness === 'UNKNOWN') {
      throw new Error(`Could not tell whether lanyd ${transaction.candidateVersion} is running.`)
    }
    return {
      outcome: 'refused',
      verdict: 'live',
      code: LANYD_RECOVERY_CHANGED_STATE_CODE,
      reason:
        `An older Lany Agent left version ${transaction.candidateVersion} running without finishing ` +
        'its update, and did not record which app started it, so it was neither committed nor ' +
        'stopped. Recover to stop it, restore the prelaunch snapshot and restart the previous ' +
        'build; what it changed is discarded.'
    }
  }
  // Undo must rule out an unprovable candidate before starting another slot.
  if (candidateLiveness === 'UNKNOWN') {
    return null
  }
  let readiness: ServeReadiness
  try {
    readiness = await ensureLanydSlotServing(options, candidate)
  } catch (error) {
    // Only candidate evidence permits undo; unanswered hosts retain the fence.
    if (error instanceof LanydActiveReadinessError && error.verdict !== 'unverifiable') {
      // Undo still follows; the failed candidate launch is a failed run all the same.
      return isLanydLaunchFailure(error) ? { launchFailure: error } : null
    }
    throw error
  }
  const now = new Date()
  const recordAfter = withActivatedVersion(
    transaction.recordBefore,
    transaction.candidateVersion,
    snapshotState === 'captured'
      ? {
          dirName: transaction.snapshot.dirName,
          takenBeforeVersion: transaction.candidateVersion,
          readableByVersion: incumbent,
          takenAt: transaction.startedAt
        }
      : null,
    now,
    transaction.candidateAppVersion ?? undefined
  )
  await writeLanydActivationTransaction(
    options,
    withLanydActivationCandidateReady(transaction, recordAfter, now)
  )
  await writeLanydActivationRecord(options, recordAfter)
  return readiness
}
