import type { LanydActivationLockControl } from './lanyd-activation-lock'
import type { LanydSnapshotVerdict } from './lanyd-activation-transaction'
import type { LanydCandidateProcess } from './lanyd-foreground-candidate-process'
import { lanydStopFreedTheHost } from '../install/lanyd-remote-process-control'
import {
  LANYD_LAUNCHER_FILENAME,
  LANYD_SERVER_ENTRY_FILENAME
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { LANYD_STANDALONE_POSIX_EXECUTABLE } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-executable'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { isWindowsRemoteHost, joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'
import {
  LANYD_PID_FILENAME,
  POSIX_NO_SUCH_PROCESS_CASE,
  posixProcessArgsShellFunction
} from '../install/lanyd-remote-host-support'
import {
  lanydLivenessProbeCommand,
  lanydLivenessProvenExited,
  parseLanydLiveness
} from '../install/lanyd-remote-launch'
import {
  posixSlotLivePidShellFunction,
  posixSlotServerArgsMatchShellFunction
} from '../install/lanyd-remote-pid-marker'
import {
  execLanydRemote,
  withoutAbortSignal,
  type LanydLaunchOwnership
} from '../install/lanyd-remote-runtime-control'
import {
  launchLanydSlot,
  lanydSlotDir,
  resolveLanydSlotIdentity,
  slotProvenStopped,
  stopLanydSlot,
  LANYD_SLOT_STOP_WAIT_SECONDS,
  type LanydSlotIdentity,
  type LanydSlotOptions
} from './lanyd-recovery-slot'
import {
  recoverLanydIncumbent,
  type LanydIncumbentRecoveryOptions
} from './lanyd-incumbent-recovery'
import { errorMessage } from '../../../shared/errors/error-message'
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'

/** A stopped incumbent this update never relaunches needs no build hash; an unreadable one must not block it (#52171). */
export async function resolveTransactionIncumbent(
  options: LanydSlotOptions,
  version: string,
  leaveStopped: boolean
): Promise<LanydSlotIdentity | { unverified: string }> {
  try {
    return await resolveLanydSlotIdentity(options, version)
  } catch (error) {
    if (isUnconfirmedSshCommandTermination(error)) {
      throw error
    }
    return leaveStopped
      ? { version, remoteDir: lanydSlotDir(options, version), buildHash: '' }
      : { unverified: errorMessage(error) }
  }
}

const LEFT_STOPPED = (version: string): string =>
  `lanyd ${version} was not running before this update and could not start, so it was left ` +
  'stopped. Lany Agent will try the update again.'

/** Return null on proven exit; otherwise retain the fence when a delivered stop may still change the host. */
export async function stopTransactionIncumbent(
  options: LanydSlotOptions,
  incumbent: LanydSlotIdentity,
  lock: LanydActivationLockControl,
  /** Called when the stop signalled a live process: that incumbent was serving and must be relaunched on rollback. */
  onSignalled?: () => void,
  /** The candidate slot, whose runtime can read owner records if the incumbent's broke. */
  candidateDir?: string
): Promise<{ reason: string; stopMayBeUnderway: boolean } | null> {
  const stopped = await stopLanydSlot(options, incumbent.remoteDir, false)
  if (stopped === 'stopped') {
    onSignalled?.()
  }
  if (lanydStopFreedTheHost(stopped)) {
    return null
  }
  // No stop was sent: a slot that died before readiness (or exec) has no PID to agree with (#52171).
  if (
    (stopped === 'unknown' || stopped === 'no-pid') &&
    (await slotProvenStopped(options, incumbent.remoteDir, candidateDir ? [candidateDir] : []))
  ) {
    return null
  }
  // Only a stop that may have been delivered can still change the host; otherwise nothing happened.
  const stopMayBeUnderway = stopped === 'still-running' || stopped === 'unconfirmed'
  if (stopMayBeUnderway) {
    lock.retain()
  }
  return {
    reason:
      `Could not verify that lanyd ${incumbent.version} exited within ` +
      `${LANYD_SLOT_STOP_WAIT_SECONDS}s (${stopped}).`,
    stopMayBeUnderway
  }
}

export async function restartAfterSnapshotFailure(
  options: LanydSlotOptions,
  incumbent: LanydSlotIdentity,
  lock: LanydActivationLockControl,
  /** The incumbent was proven not running and could not start before this update (#52171). */
  leaveStopped = false
): Promise<string> {
  if (leaveStopped) {
    // Nothing changed the state and nothing ran before; relaunching a known-failing slot would only retain the fence.
    lock.recovered()
    return LEFT_STOPPED(incumbent.version)
  }
  try {
    await launchLanydSlot(withoutAbortSignal(options), incumbent)
    lock.recovered()
    return `lanyd ${incumbent.version} was restarted and is serving again.`
  } catch (error) {
    lock.retain()
    return `restarting lanyd ${incumbent.version} failed: ${errorMessage(error)} This host requires recovery.`
  }
}

/** Restore changed state and incumbent only after both slots prove exit; refusal retains the fence. */
export async function putTransactionIncumbentBack(
  options: LanydIncumbentRecoveryOptions,
  lock: LanydActivationLockControl,
  input: {
    transactionStartedAt: string
    launchedVersion: string | null
    incumbent: LanydSlotIdentity | null
    restoreState: LanydSnapshotVerdict | null
    launchedFromState?: LanydSnapshotVerdict | null
    candidateProcess?: LanydCandidateProcess
  },
  /** False when the caller saw only its own child exit: the slots are then probed again. */
  slotsProvenExited = true
): Promise<string | null> {
  try {
    const recovery = await recoverLanydIncumbent(withoutAbortSignal(options), {
      ...input,
      slotsProvenExited
    })
    if (recovery.outcome === 'refused') {
      lock.retain()
      return recovery.reason
    }
    lock.recovered()
    return null
  } catch (error) {
    lock.retain()
    return `Restoring the previous version failed: ${errorMessage(error)} This host requires recovery.`
  }
}

/** Stop the rejected candidate before safely restoring incumbent state. */
export async function restoreAfterRejectedCandidate(
  options: LanydSlotOptions,
  lock: LanydActivationLockControl,
  input: {
    launchedDir: string
    launchedVersion: string
    transactionStartedAt: string
    incumbent: LanydSlotIdentity | null
    restoreState: LanydSnapshotVerdict | null
    launchedFromState?: LanydSnapshotVerdict | null
    /** See restartAfterSnapshotFailure: restore state, but do not relaunch an unstartable incumbent. */
    leaveIncumbentStopped?: boolean
    /** Distinguishes whether this attempt spawned, reused, or was blocked before spawning. */
    launchOwnership?: LanydLaunchOwnership
    /** Spawned POSIX PID so rejection cleanup never stops a later launch in the same slot. */
    launchSpawnedPid?: number | null
  }
): Promise<string> {
  const { launchedDir, leaveIncumbentStopped, launchOwnership, launchSpawnedPid, ...restore } =
    input
  if (launchOwnership === 'reused') {
    lock.retain()
    return (
      `lanyd ${input.launchedVersion} was already running before this launch attempt, so it was ` +
      'not stopped and nothing was restored over state it may own. This host requires recovery.'
    )
  }
  const blockedProbeCommand = isWindowsRemoteHost(options.host)
    ? lanydLivenessProbeCommand(options.host, launchedDir)
    : (() => {
        const lockDir = quotePosixShell(
          joinRemotePath(options.host, launchedDir, '.lanyd-launch.lock.d')
        )
        const launcher = quotePosixShell(
          joinRemotePath(options.host, launchedDir, LANYD_LAUNCHER_FILENAME)
        )
        const server = quotePosixShell(
          joinRemotePath(options.host, launchedDir, LANYD_SERVER_ENTRY_FILENAME)
        )
        const standalone = quotePosixShell(
          joinRemotePath(options.host, launchedDir, LANYD_STANDALONE_POSIX_EXECUTABLE)
        )
        const pidFile = quotePosixShell(
          joinRemotePath(options.host, launchedDir, LANYD_PID_FILENAME)
        )
        const slotDir = quotePosixShell(launchedDir)
        // Require a UID-scoped slot-wide scan (safe under hidepid=1, without a self-matching subshell) plus PID marker check.
        return (
          `if [ -e ${lockDir} ]; then echo UNKNOWN; exit 0; fi; ` +
          `lanyd_ldir=${slotDir}; lanyd_pid=${pidFile}; lanyd_launcher=${launcher}; lanyd_server=${server}; lanyd_standalone=${standalone}; lanyd_legacy_rt=${quotePosixShell(options.nodePath ?? '')}; ` +
          `${posixProcessArgsShellFunction()} ` +
          `lanyd_pid_state() { lanyd_pe=$(LC_ALL=C kill -0 "$1" 2>&1) || { case "$lanyd_pe" in ${POSIX_NO_SUCH_PROCESS_CASE}) return 1;; *) return 2;; esac; }; lanyd_st=$(ps -o stat= -p "$1" 2>/dev/null) && [ -n "$lanyd_st" ] || lanyd_st=$(cat "/proc/$1/stat" 2>/dev/null) && lanyd_st=\${lanyd_st##*") "}; case "$lanyd_st" in Z*) return 1;; esac; return 0; }; ` +
          `${posixSlotServerArgsMatchShellFunction()} ${posixSlotLivePidShellFunction()} ` +
          'lanyd_slot_live_pid; case $? in 1) ;; 0) echo LIVE; exit 0 ;; *) echo UNKNOWN; exit 0 ;; esac; ' +
          'lanyd_bp=$(cat "$lanyd_pid" 2>/dev/null); ' +
          'case "$lanyd_bp" in "" | 0* | *[!0-9]* ) echo DEAD ;; * ) ' +
          'lanyd_pid_state "$lanyd_bp"; case $? in 1) echo DEAD ;; 0) lanyd_ma=$(lanyd_args "$lanyd_bp") && { lanyd_matches_args "$lanyd_ma" && echo LIVE || echo DEAD; } || echo UNKNOWN ;; *) echo UNKNOWN ;; esac ;; esac; ' +
          `if [ -e ${lockDir} ]; then echo UNKNOWN; fi`
        )
      })()
  const blockedSlotCleared = async (): Promise<string> => {
    const cleanOptions = withoutAbortSignal(options)
    const liveness = parseLanydLiveness(await execLanydRemote(cleanOptions, blockedProbeCommand))
    if (!lanydLivenessProvenExited(liveness)) {
      return liveness.toLowerCase()
    }
    const fallbackDirs = input.incumbent ? [input.incumbent.remoteDir] : []
    const cleared = await slotProvenStopped(cleanOptions, launchedDir, fallbackDirs)
    if (!cleared) {
      return 'data-root-held'
    }
    const finalLiveness = parseLanydLiveness(
      await execLanydRemote(cleanOptions, blockedProbeCommand)
    )
    return lanydLivenessProvenExited(finalLiveness) ? 'already-exited' : finalLiveness.toLowerCase()
  }
  const canStopVerifiedCandidate =
    launchOwnership === 'launched' &&
    (isWindowsRemoteHost(options.host) || launchSpawnedPid != null)
  const rawStopped = !canStopVerifiedCandidate
    ? await blockedSlotCleared().catch((error: unknown) => `unverifiable: ${errorMessage(error)}`)
    : await stopLanydSlot(
        withoutAbortSignal(options),
        launchedDir,
        true,
        launchSpawnedPid ?? undefined
      ).catch((error: unknown) => `unverifiable: ${errorMessage(error)}`)
  const stopped =
    canStopVerifiedCandidate &&
    (rawStopped === 'stopped' || rawStopped === 'no-pid' || rawStopped === 'already-exited')
      ? await blockedSlotCleared().catch((error: unknown) => `unverifiable: ${errorMessage(error)}`)
      : rawStopped
  if (stopped !== 'stopped' && stopped !== 'already-exited') {
    lock.retain()
    return (
      `lanyd ${input.launchedVersion} could not be confirmed stopped (${stopped}), so nothing ` +
      'was restored over state it may still own. This host requires recovery.'
    )
  }
  const failure = await putTransactionIncumbentBack(
    leaveIncumbentStopped ? { ...options, skipIncumbentLaunch: true } : options,
    lock,
    restore
  )
  return (
    failure ??
    (input.incumbent && leaveIncumbentStopped
      ? LEFT_STOPPED(input.incumbent.version)
      : input.incumbent
        ? `lanyd ${input.incumbent.version} was restarted and is serving again.`
        : 'No previous version was active, so this host is now serving nothing.')
  )
}
