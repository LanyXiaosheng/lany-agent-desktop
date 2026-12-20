/** Journal durably before mutation so interrupted deploys can finish or recover. Release the fence only once the host is provably settled on one slot. */
import { lanydRemoteBaseDir } from '../install/lanyd-remote-windows-node'
import { randomUUID } from 'node:crypto'
import type { LanydDeployOptions, LanydDeployResult } from '../install/lanyd-remote-deploy'
import { withActivatedVersion } from './lanyd-activation-record'
import {
  readLanydActivationRecord,
  writeLanydActivationRecord
} from './lanyd-activation-record-store'
import { launchAndJudgeLanydSlot } from './lanyd-candidate-launch-verdict'
import { recountLostInProcessCount } from './lanyd-update-plan'
import {
  asksCandidateForLiveDaemons,
  awaitsCandidateDaemonProbe,
  censusForLockedRecord,
  countedLockedRecord,
  lanydUpdatePlanner,
  type LanydUpdatePlan
} from './lanyd-activation-census'
import { runFencedStop } from './lanyd-fenced-stop'
import { LANYD_LOG_FILENAME } from '../install/lanyd-remote-host-support'
import {
  LANYD_SNAPSHOT_SPACE_INSUFFICIENT_CODE,
  lanydSnapshotRoomRefusal
} from '../host-state/lanyd-snapshot-room'
import { lanydSnapshotDirName } from '../host-state/lanyd-state-snapshot'
import { captureLanydActivationSnapshot } from './lanyd-activation-snapshot-capture'
import { joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'
import { computeLocalLanydBuildHash } from '../install/lanyd-local-build-hash'
import { preflightLanydCandidate } from './lanyd-candidate-preflight'
import type { LanydActivationLockControl } from './lanyd-activation-lock'
import type { LanydActivateTransaction } from './lanyd-activation-transaction'
import {
  createLanydActivationTransaction,
  withLanydActivationCandidateReady,
  withLanydActivationIncumbentStopped,
  withLanydActivationSnapshot
} from './lanyd-activation-transaction-transitions'
import { writeLanydActivationTransaction } from './lanyd-activation-transaction-store'
import { execLanydRemoteOr, withoutAbortSignal } from '../install/lanyd-remote-runtime-control'
import {
  initialLanydActivationAdmissionCommand,
  parseInitialLanydActivationAdmission
} from './lanyd-initial-activation-admission'
import { lanydSlotDir, type LanydSlotIdentity } from './lanyd-recovery-slot'
import {
  resolveTransactionIncumbent,
  restartAfterSnapshotFailure,
  restoreAfterRejectedCandidate,
  stopTransactionIncumbent
} from './lanyd-transaction-incumbent'
import { withLanydLogTail } from '../install/lanyd-remote-log-tail'
import { lanydCandidateLaunchFailureCode } from '../../lanyd/diagnostics/lanyd-host-unavailable'
import { errorMessage } from '../../../shared/errors/error-message'

type Outcome = Extract<LanydDeployResult, { outcome: 'installed-not-activated' }>

export const LANYD_ACTIVATION_POLICY_REFUSED_CODE = 'lanyd_activation_policy_refused'

export async function activateInstalledLanyd(
  options: LanydDeployOptions & { localLanydDir: string },
  fullVersion: string,
  remoteDir: string,
  lock: LanydActivationLockControl
): Promise<LanydDeployResult> {
  const now = options.now ?? ((): Date => new Date())
  const notActivated = (
    code: string,
    reason: string,
    extra: { startCheckFailed?: true; forceable?: true; liveTerminals?: number } = {}
  ): Outcome => ({ outcome: 'installed-not-activated', fullVersion, code, reason, ...extra })
  const deferred = (defer: Extract<LanydUpdatePlan, { action: 'defer' }>): Outcome =>
    notActivated(defer.code, defer.reason, {
      ...(defer.forceable ? { forceable: true as const } : {}),
      ...(defer.liveTerminals !== undefined ? { liveTerminals: defer.liveTerminals } : {})
    })
  const record = await readLanydActivationRecord(options)
  const planFor = lanydUpdatePlanner(record, fullVersion, options.force)
  const census = censusForLockedRecord(options, record)
  let plan = planFor(census)
  if (plan.action === 'noop') {
    return { outcome: 'already-active', fullVersion }
  }
  const refusal = options.admitRecord?.(record, fullVersion)
  if (refusal) {
    return notActivated(LANYD_ACTIVATION_POLICY_REFUSED_CODE, refusal)
  }
  // Read the candidate's identity before any stop: a bundle without the Node launcher
  // (e.g. a standalone Bun build) must refuse here, while the incumbent still serves.
  let candidateBuildHash: string
  try {
    candidateBuildHash = computeLocalLanydBuildHash(options.localLanydDir)
  } catch (error) {
    return notActivated(
      'lanyd_candidate_identity_unreadable',
      `The ${fullVersion} bundle at ${options.localLanydDir} has no readable launcher to prove ` +
        `which build a launch serves: ${errorMessage(error)} Nothing was stopped.`,
      { startCheckFailed: true }
    )
  }
  const asksCandidate = asksCandidateForLiveDaemons(census, options.force)
  if (plan.action === 'defer' && !awaitsCandidateDaemonProbe(census, plan, asksCandidate)) {
    return deferred(plan)
  }
  const preflight = await preflightLanydCandidate(
    { ...options, remoteInstallDir: remoteDir, fullVersion },
    asksCandidate
  )
  if ('failure' in preflight) {
    return notActivated(preflight.code, preflight.failure, { startCheckFailed: true })
  }
  const { hostDaemonProtocols } = preflight
  plan = planFor(census, hostDaemonProtocols)
  if (plan.action === 'defer') {
    return deferred(plan)
  }

  // Proven not running and unstartable (#52171): it is never relaunched here, so its hash is not needed.
  let leaveStopped = census.incumbentStopped === true
  let incumbent: LanydSlotIdentity | null = null
  if (record.active) {
    const resolved = await resolveTransactionIncumbent(options, record.active, leaveStopped)
    if ('unverified' in resolved) {
      return notActivated(
        'lanyd_incumbent_identity_unverifiable',
        `The active lanyd ${record.active} build identity could not be verified before ` +
          `stopping it: ${resolved.unverified} Nothing was stopped.`
      )
    }
    incumbent = resolved
  } else {
    const admission = parseInitialLanydActivationAdmission(
      await execLanydRemoteOr(
        options,
        initialLanydActivationAdmissionCommand(
          options.host,
          options.userDataDir,
          remoteDir,
          options.nodePath
        )
      )
    )
    if (admission.decision === 'defer') {
      return notActivated(admission.code, admission.reason)
    }
  }

  // Scan snapshot room before recount so slow scans cannot outdate stop admission.
  const roomless = await lanydSnapshotRoomRefusal(options, record, fullVersion)
  if (roomless) {
    return notActivated(LANYD_SNAPSHOT_SPACE_INSUFFICIENT_CODE, roomless)
  }

  const startedAt = now()
  let transaction: LanydActivateTransaction = createLanydActivationTransaction({
    transactionId: randomUUID(),
    candidateVersion: fullVersion,
    appVersion: options.appVersion,
    recordBefore: record,
    snapshotDirName: lanydSnapshotDirName(fullVersion, startedAt.getTime()),
    now: startedAt
  })
  const beginMutating = (): void => {
    lock.retainOnError()
    // After mutation starts, cancellation would strand a stopped host; finish or roll back.
    options = withoutAbortSignal(options)
  }
  if (incumbent) {
    // Recount immediately before stop; the initial census may predate a long upload.
    const fenced = await runFencedStop({
      recountCensus: () =>
        countedLockedRecord(options, record)
          ? options.recountCensus()
          : Promise.reject(new Error('not the incumbent this update counted')),
      releaseIncumbentAdmission: options.releaseIncumbentAdmission,
      now: () => now().getTime(),
      refuse: (recounted) => {
        const plan =
          recountLostInProcessCount(census, recounted) ?? planFor(recounted, hostDaemonProtocols)
        return plan.action === 'defer' ? deferred(plan) : null
      },
      prepare: () => writeLanydActivationTransaction(options, transaction),
      stale: () =>
        notActivated(
          'lanyd_update_terminal_census_unavailable',
          'The terminal count went stale before the current server could be stopped, so nothing ' +
            'was stopped. Lany Agent will try the update again.'
        ),
      stop: () => {
        beginMutating()
        // A stop that signalled a live process proves the incumbent was serving after all.
        return stopTransactionIncumbent(
          options,
          incumbent,
          lock,
          () => {
            leaveStopped = false
          },
          remoteDir
        )
      },
      stopMayHaveBeenSent: (unstopped) => unstopped === null || unstopped.stopMayBeUnderway
    })
    if ('refused' in fenced) {
      return fenced.refused
    }
    if (fenced.stopped) {
      return notActivated(
        'lanyd_outgoing_stop_incomplete',
        `${fenced.stopped.reason} No snapshot was taken and the candidate was not started. Lany Agent ` +
          'requires matching runtime readiness before signaling an incumbent and confirmed exit ' +
          'before snapshotting.'
      )
    }
  } else {
    await writeLanydActivationTransaction(options, transaction)
    beginMutating()
  }
  transaction = withLanydActivationIncumbentStopped(transaction, now())
  await writeLanydActivationTransaction(options, transaction)

  const captured = await captureLanydActivationSnapshot(options, transaction, record)
  if (captured.state === 'failed') {
    const { reason } = captured
    const restarted = incumbent
      ? ` The incumbent was stopped before snapshotting; ${await restartAfterSnapshotFailure(options, incumbent, lock, leaveStopped)}`
      : ''
    throw new Error(
      `Could not snapshot ${options.userDataDir} before activating ${fullVersion}` +
        `${reason ? `: ${reason}` : ''}. Lany Agent's persisted state carries no schema version, so ` +
        'without a snapshot a rollback has no way back. Refusing to activate. Fix what stops ' +
        `the copy (often a full disk or quota on ${lanydRemoteBaseDir(options.host, options.remoteHome)}), ` +
        `then reconnect.${restarted}`
    )
  }
  const { snapshot } = captured
  transaction = withLanydActivationSnapshot(transaction, captured.state, now())
  await writeLanydActivationTransaction(options, transaction)

  const { verdict, launchError, launchOwnership, launchSpawnedPid } = await launchAndJudgeLanydSlot(
    options,
    {
      remoteInstallDir: remoteDir,
      fullVersion,
      buildHash: candidateBuildHash
    }
  )
  if (verdict.decision === 'reject') {
    const [code, reason] =
      launchError === undefined
        ? [verdict.code, verdict.reason]
        : [
            lanydCandidateLaunchFailureCode(launchError),
            `The candidate failed while starting: ${errorMessage(launchError)}`
          ]
    const restored = await restoreAfterRejectedCandidate(options, lock, {
      launchedDir: lanydSlotDir(options, transaction.candidateVersion),
      launchedVersion: transaction.candidateVersion,
      transactionStartedAt: transaction.startedAt,
      incumbent,
      restoreState: transaction.snapshot,
      leaveIncumbentStopped: leaveStopped,
      launchOwnership,
      launchSpawnedPid
    })
    const located =
      `${reason} Candidate stderr is at ` +
      `${joinRemotePath(options.host, remoteDir, LANYD_LOG_FILENAME)}. ${restored}`
    return notActivated(code, await withLanydLogTail(options, remoteDir, located), {
      startCheckFailed: true
    })
  }

  const recordAfter = withActivatedVersion(record, fullVersion, snapshot, now(), options.appVersion)
  transaction = withLanydActivationCandidateReady(transaction, recordAfter, now())
  await writeLanydActivationTransaction(options, transaction)
  await writeLanydActivationRecord(options, recordAfter)
  return { outcome: 'installed-and-activated', fullVersion, verdict }
}
