import { lanydRemoteBaseDir } from '../install/lanyd-remote-windows-node'
import { randomUUID } from 'node:crypto'
import type { LanydRollbackOptions, LanydRollbackResult } from '../install/lanyd-remote-rollback'
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'
import { withRolledBackVersion } from '../activation/lanyd-activation-record'
import { writeLanydActivationRecord } from '../activation/lanyd-activation-record-store'
import { launchAndJudgeLanydSlot } from '../activation/lanyd-candidate-launch-verdict'
import { assessLanydRollback } from './lanyd-rollback-safety'
import { LANYD_LOG_FILENAME } from '../install/lanyd-remote-host-support'
import {
  captureLanydStateSnapshotCommand,
  lanydRollbackRescueDirName,
  parseLanydSnapshotCapture,
  parseLanydSnapshotPresence,
  parseLanydSnapshotRestore,
  probeLanydStateSnapshotCommand,
  restoreLanydStateSnapshotCommand
} from '../host-state/lanyd-state-snapshot'
import {
  newestStateMtimeCommand,
  parseNewestStateMtimeSeconds
} from '../host-state/lanyd-state-newest-mtime'
import { joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'
import type { LanydActivationLockControl } from '../activation/lanyd-activation-lock'
import {
  rollbackStartingState,
  type LanydRollbackTransaction
} from '../activation/lanyd-activation-transaction'
import {
  createLanydRollbackTransaction,
  withLanydRollbackPhase,
  withLanydRollbackRescue
} from '../activation/lanyd-activation-transaction-transitions'
import { writeLanydActivationTransaction } from '../activation/lanyd-activation-transaction-store'
import {
  ROLLBACK_STALE_COUNT,
  rollbackLiveChatRefusal,
  rollbackRecountRefusal
} from './lanyd-rollback-admission'
import { createLanydManagedStopRequest } from './lanyd-managed-remote-stop'
import { runFencedStop } from '../activation/lanyd-fenced-stop'
import { execLanydRemoteOr, withoutAbortSignal } from '../install/lanyd-remote-runtime-control'
import { execLanydStateMutationOr } from '../host-state/lanyd-state-mutation-exec'
import {
  lanydSlotDir,
  resolveLanydSlotIdentity,
  type LanydSlotIdentity
} from '../activation/lanyd-recovery-slot'
import { lanydSnapshotPath } from '../activation/lanyd-incumbent-recovery'
import {
  putTransactionIncumbentBack,
  restoreAfterRejectedCandidate
} from '../activation/lanyd-transaction-incumbent'
import {
  readLanydRollbackBarrierTarget,
  rollbackBarrierRefusal,
  stopIncumbentBehindTerminalBarrier
} from './lanyd-rollback-terminal-barrier'
import { withLanydLogTail } from '../install/lanyd-remote-log-tail'
import { errorMessage } from '../../../shared/errors/error-message'

async function stateWritesSinceActivation(options: LanydRollbackOptions): Promise<boolean | null> {
  const activatedAtSeconds = Math.floor(Date.parse(options.record.activatedAt ?? '') / 1000)
  if (!Number.isFinite(activatedAtSeconds)) {
    return null
  }
  const newest = parseNewestStateMtimeSeconds(
    await execLanydRemoteOr(
      options,
      newestStateMtimeCommand(
        options.host,
        options.userDataDir,
        lanydRemoteBaseDir(options.host, options.remoteHome)
      )
    )
  )
  return newest === null ? null : newest >= activatedAtSeconds
}

export async function rollbackLanydLocked(
  options: LanydRollbackOptions,
  lock: LanydActivationLockControl
): Promise<LanydRollbackResult> {
  const liveChats = rollbackLiveChatRefusal(options.census)
  if (liveChats) {
    return liveChats
  }
  const now = options.now ?? ((): Date => new Date())
  const snapshot = options.record.snapshot
  const presence = snapshot
    ? parseLanydSnapshotPresence(
        await execLanydRemoteOr(
          options,
          probeLanydStateSnapshotCommand(
            options.host,
            lanydSnapshotPath(options, snapshot.dirName),
            lanydRemoteBaseDir(options.host, options.remoteHome)
          )
        )
      )
    : 'absent'
  const safety = assessLanydRollback({
    record: options.record,
    snapshotPresent: presence === 'unverifiable' ? null : presence === 'present',
    census: options.census,
    targetDaemonProtocol: options.targetDaemonProtocol,
    stateWritesSinceActivation: await stateWritesSinceActivation(options)
  })
  if (safety.safety === 'unsafe') {
    return { outcome: 'refused', code: safety.code, reason: safety.reason }
  }
  if (!snapshot || !options.record.active) {
    return {
      outcome: 'refused',
      code: 'lanyd_rollback_no_active',
      reason: 'No lanyd version is active on this host, so there is nothing to roll back from.'
    }
  }
  let incumbent: LanydSlotIdentity
  try {
    incumbent = await resolveLanydSlotIdentity(options, options.record.active)
  } catch (error) {
    if (isUnconfirmedSshCommandTermination(error)) {
      throw error
    }
    return {
      outcome: 'refused',
      code: 'lanyd_rollback_active_identity_unverifiable',
      reason: `The active lanyd identity could not be verified: ${errorMessage(error)} Nothing was changed.`
    }
  }

  const barrierTarget = await readLanydRollbackBarrierTarget(options, incumbent.version)
  if (barrierTarget.state === 'refused') {
    return { outcome: 'refused', code: barrierTarget.code, reason: barrierTarget.reason }
  }
  const startedAt = now()
  let transaction: LanydRollbackTransaction = createLanydRollbackTransaction({
    transactionId: randomUUID(),
    incumbentVersion: incumbent.version,
    targetVersion: safety.target,
    recordBefore: options.record,
    recordAfter: withRolledBackVersion(options.record, startedAt),
    rescueDirName: lanydRollbackRescueDirName(incumbent.version, startedAt.getTime()),
    now: startedAt
  })
  const fenced = await runFencedStop({
    admissionFenceId: barrierTarget.fencedManagedStop ? transaction.transactionId : undefined,
    recountCensus: options.recountCensus,
    releaseIncumbentAdmission: options.releaseIncumbentAdmission,
    now: () => now().getTime(),
    refuse: (census) => rollbackRecountRefusal(census, barrierTarget.fencedManagedStop),
    prepare: (deadline) => {
      if (deadline !== undefined) {
        lock.retainOnError()
        transaction = {
          ...transaction,
          stopRequest: createLanydManagedStopRequest(
            barrierTarget.context,
            transaction.transactionId,
            deadline
          )
        }
      }
      return writeLanydActivationTransaction(options, transaction)
    },
    stale: () => ROLLBACK_STALE_COUNT,
    stop: (stillFenced) => {
      lock.retainOnError()
      // Cancellation after mutation could strand a stopped host; finish or recover instead.
      options = withoutAbortSignal(options)
      // Pre-lock census can go stale; the fenced stop supplies the terminal-safety proof.
      return stopIncumbentBehindTerminalBarrier(
        options,
        transaction.stopRequest ??
          createLanydManagedStopRequest(barrierTarget.context, transaction.transactionId),
        stillFenced
      )
    },
    // Withdrawn stops leave the incumbent serving and needing admission reopened.
    stopMayHaveBeenSent: (barrier) => barrier.state !== 'withdrawn'
  })
  if ('refused' in fenced) {
    return fenced.refused
  }
  const blocked = rollbackBarrierRefusal(fenced.stopped)
  if (blocked) {
    if (blocked.retainFence) {
      lock.retain()
    }
    const recovered = blocked.restartIncumbent
      ? ` ${await putIncumbentBack(options, lock, transaction, incumbent)}`
      : ''
    return { outcome: blocked.outcome, code: blocked.code, reason: blocked.reason + recovered }
  }
  transaction = withLanydRollbackPhase(transaction, 'incumbent-stopped', now())
  await writeLanydActivationTransaction(options, transaction)

  const rescue = parseLanydSnapshotCapture(
    await execLanydStateMutationOr(
      options,
      captureLanydStateSnapshotCommand(
        options.host,
        options.userDataDir,
        lanydSnapshotPath(options, transaction.rescue.dirName),
        lanydRemoteBaseDir(options.host, options.remoteHome)
      )
    )
  )
  if (rescue === 'failed') {
    const recovered = await putIncumbentBack(options, lock, transaction, incumbent)
    return {
      outcome: 'failed',
      code: 'lanyd_rollback_rescue_snapshot_failed',
      reason:
        'The current state could not be preserved in a rescue snapshot, so the data root was ' +
        `not replaced. ${recovered}`
    }
  }
  transaction = withLanydRollbackRescue(transaction, rescue, now())
  await writeLanydActivationTransaction(options, transaction)

  // Restore before launching: older builds must never load newer state.
  const restored = parseLanydSnapshotRestore(
    await execLanydStateMutationOr(
      options,
      restoreLanydStateSnapshotCommand(
        options.host,
        options.userDataDir,
        lanydSnapshotPath(options, snapshot.dirName),
        lanydRemoteBaseDir(options.host, options.remoteHome)
      )
    )
  )
  if (restored !== 'restored') {
    const recovered = await putIncumbentBack(options, lock, transaction, incumbent)
    return {
      outcome: 'failed',
      code: 'lanyd_rollback_restore_failed',
      reason: `The pre-activation snapshot could not be restored (${restored}). ${recovered}`
    }
  }
  transaction = withLanydRollbackPhase(transaction, 'rollback-state-restored', now())
  await writeLanydActivationTransaction(options, transaction)

  const targetDir = lanydSlotDir(options, safety.target)
  const { verdict, launchError, launchOwnership, launchSpawnedPid } = await launchAndJudgeLanydSlot(
    options,
    {
      remoteInstallDir: targetDir,
      fullVersion: safety.target,
      buildHash: options.targetBuildHash
    }
  )
  if (verdict.decision === 'reject') {
    const reason =
      launchError === undefined
        ? verdict.reason
        : `It failed while starting: ${errorMessage(launchError)}`
    const recovered = await restoreAfterRejectedCandidate(options, lock, {
      launchedDir: targetDir,
      launchedVersion: safety.target,
      transactionStartedAt: transaction.startedAt,
      incumbent,
      restoreState: rescueVerdict(transaction),
      launchedFromState: rollbackStartingState(transaction),
      launchOwnership,
      launchSpawnedPid
    })
    return {
      outcome: 'failed',
      code: launchError === undefined ? verdict.code : 'lanyd_rollback_target_launch_failed',
      reason: await withLanydLogTail(
        options,
        targetDir,
        `The rollback target ${safety.target} did not come up healthy: ${reason} ${recovered} ` +
          `Its stderr is at ${joinRemotePath(options.host, targetDir, LANYD_LOG_FILENAME)}.`
      )
    }
  }

  // Until target readiness is proven, active must still identify the recoverable incumbent.
  transaction = withLanydRollbackPhase(transaction, 'target-ready', now())
  await writeLanydActivationTransaction(options, transaction)
  await writeLanydActivationRecord(options, transaction.recordAfter)
  return {
    outcome: 'rolled-back',
    target: safety.target,
    discarded: safety.safety === 'lossy' ? safety.discards : [],
    verdict
  }
}

type RestoreState = Parameters<typeof putTransactionIncumbentBack>[2]['restoreState']

function rescueVerdict(transaction: LanydRollbackTransaction): RestoreState {
  return transaction.rescue.state === 'pending' ? null : transaction.rescue
}

async function putIncumbentBack(
  options: LanydRollbackOptions,
  lock: LanydActivationLockControl,
  transaction: LanydRollbackTransaction,
  incumbent: LanydSlotIdentity
): Promise<string> {
  const failure = await putTransactionIncumbentBack(options, lock, {
    transactionStartedAt: transaction.startedAt,
    launchedVersion: null,
    incumbent,
    restoreState: rescueVerdict(transaction)
  })
  return failure ?? `lanyd ${incumbent.version} was restored and is serving again.`
}
