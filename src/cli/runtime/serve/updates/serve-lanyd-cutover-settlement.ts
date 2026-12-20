/** Ends a cutover on one proven slot. */
import { join } from 'node:path'
import type { LanydPendingActivationIntent } from '../../../../shared/remote-runtime/serve-supervisor/lanyd-supervised-update-handoff'
import type { LanydActivationLockControl } from '../../../../main/managed-server/activation/lanyd-activation-lock'
import type {
  LanydActivationRecord,
  LanydBaseIdentity,
  LanydStateSnapshot
} from '../../../../main/managed-server/activation/lanyd-activation-record'
import type { LanydActivateTransaction } from '../../../../main/managed-server/activation/lanyd-activation-transaction'
import type {
  LanydSlotIdentity,
  LanydSlotOptions
} from '../../../../main/managed-server/activation/lanyd-recovery-slot'
import {
  putTransactionIncumbentBack,
  readRemoteLanydBuildHash,
  resolveLanydSlotIdentity,
  withActivatedVersion,
  withLanydActivationCandidateReady,
  writeLanydActivationRecord,
  writeLanydActivationTransaction
} from '../../../../main/managed-server/lanyd-serve-update-runtime'
import { baseOutranksActiveSlot, readBaseTarballManifest } from './serve-lanyd-slot-selection'
import { supervisedLanydRecoveryOptions } from './serve-lanyd-recovery-options'
import {
  clearLanydUpdateFailureNotice,
  writeLanydUpdateFailureNotice
} from './serve-lanyd-pending-intent'

/** Identifies the build to return to on rollback, matching boot selection when a newer base tarball outranks the record. */
export async function resolveCutoverIncumbent(options: {
  appRoot: string
  fromVersion: string
  recordBefore: LanydActivationRecord
  slotOpts: LanydSlotOptions
}): Promise<{
  incumbent: LanydSlotIdentity
  previousBase?: LanydBaseIdentity
  effectiveRecordBefore: LanydActivationRecord
}> {
  const { recordBefore, slotOpts } = options
  const base = await readBaseTarballManifest(options.appRoot)
  const incumbentIsBase = !recordBefore.active || baseOutranksActiveSlot(base, recordBefore)
  const recorded = incumbentIsBase ? base?.appVersion : recordBefore.activeAppVersion
  if (recorded !== options.fromVersion) {
    throw new Error(
      `server ${options.fromVersion} asked for the update, but the profile records ${recorded ?? 'no build'}.`
    )
  }
  if (!incumbentIsBase && recordBefore.active) {
    return {
      incumbent: await resolveLanydSlotIdentity(slotOpts, recordBefore.active),
      effectiveRecordBefore: recordBefore
    }
  }
  if (!base) {
    throw new Error('the base tarball manifest is missing.')
  }
  const remoteDir = join(options.appRoot, 'lanyd')
  const buildHash = await readRemoteLanydBuildHash(slotOpts, remoteDir)
  return {
    incumbent: { version: base.lanydVersion, remoteDir, buildHash },
    previousBase: { lanydVersion: base.lanydVersion, buildHash },
    effectiveRecordBefore: { ...recordBefore, active: null, activeAppVersion: undefined }
  }
}

/** Journal first, then the record: a crash between the two is finished by recovery, never undone. */
export async function commitActivatedLanydSlot(options: {
  slotOpts: LanydSlotOptions
  userDataPath: string
  intent: LanydPendingActivationIntent
  recordBefore: LanydActivationRecord
  snapshot: LanydStateSnapshot | null
  transaction: LanydActivateTransaction
  /** The base build a first cutover replaces; boot rollback returns to it only against this identity. */
  previousBase: LanydBaseIdentity | undefined
}): Promise<void> {
  const now = new Date()
  const recordAfter = withActivatedVersion(
    options.recordBefore,
    options.intent.candidateVersion,
    options.snapshot,
    now,
    options.intent.candidateAppVersion,
    options.previousBase
  )
  await writeLanydActivationTransaction(
    options.slotOpts,
    withLanydActivationCandidateReady(options.transaction, recordAfter, now)
  )
  await writeLanydActivationRecord(options.slotOpts, recordAfter)
  // A notice from an earlier attempt at this version would contradict the commit.
  await clearLanydUpdateFailureNotice(options.userDataPath).catch(() => undefined)
}

/**
 * The candidate never committed, so the snapshot is put back over anything it wrote, under the
 * profile's exclusive admission. If another owner is live or the restore cannot be done, fence,
 * journal and snapshot stay and nothing is started.
 */
export async function settleUnactivatedLanydCandidate(options: {
  slotOpts: LanydSlotOptions
  userDataPath: string
  intent: LanydPendingActivationIntent
  transaction: LanydActivateTransaction
  incumbent: LanydSlotIdentity
  /** False while the candidate was never spawned, so there is no state to compare. */
  launched: boolean
  lock: LanydActivationLockControl
  why: string
}): Promise<{ restored: true } | { restored: false; reason: string }> {
  const { intent, transaction } = options
  const failure = await putTransactionIncumbentBack(
    supervisedLanydRecoveryOptions({ ...options.slotOpts, userDataPath: options.userDataPath }),
    options.lock,
    {
      transactionStartedAt: transaction.startedAt,
      launchedVersion: options.launched ? intent.candidateVersion : null,
      incumbent: options.incumbent,
      restoreState: options.launched ? transaction.snapshot : null,
      candidateProcess: transaction.candidateProcess
    },
    // This run saw only its own child exit; whether anything else owns the profile is probed afresh.
    false
  )
  const reason = failure
    ? `Update to ${intent.candidateAppVersion} failed (${options.why}) and candidate slot ` +
      `${intent.candidateVersion} is stopped, but the previous build was not restored: ${failure} ` +
      `The activation fence, journal and snapshot ${transaction.snapshot.dirName} are retained.`
    : `Update to ${intent.candidateAppVersion} failed and was rolled back to ${intent.fromVersion}: ${options.why}`
  await writeLanydUpdateFailureNotice(options.userDataPath, intent.candidateAppVersion, reason)
  return failure ? { restored: false, reason } : { restored: true }
}
