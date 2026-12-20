// Wait on-host in one bounded exec; repeated SSH polling spawned process bursts and triggered Windows EDR.
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import {
  isWindowsRemoteHost,
  joinRemotePath,
  type RemoteHostPlatform
} from '../../ssh/remote-host/ssh-remote-platform'
import {
  LANYD_PID_FILENAME,
  LANYD_PID_MACHINE_FILENAME,
  LANYD_READINESS_FILENAME,
  LANYD_READINESS_MAX_BYTES,
  LANYD_LAUNCH_MACHINE_COMMAND,
  POSIX_NO_SUCH_PROCESS_CASE
} from './lanyd-remote-host-support'
import {
  parseLanydReadinessOutput,
  readLanydReadinessCommand,
  type LanydReadinessParse
} from './lanyd-remote-launch'
import {
  lanydWindowsSlotOpCommand,
  readLanydWindowsEncodedAnswer
} from './lanyd-remote-windows-node'
import { LANYD_WINDOWS_READINESS_MARKER } from '../host-state/lanyd-windows-host-script'

// Stay below the 30-second exec timeout so waits can answer before channel expiry.
export const LANYD_READINESS_WAIT_MAX_SECONDS = 20

const LANYD_LAUNCH_EXITED_MARKER = 'LANYD_LAUNCH_EXITED'

function posixReadinessWaitCommand(
  host: RemoteHostPlatform,
  remoteInstallDir: string,
  waitSeconds: number
): string {
  const file = quotePosixShell(joinRemotePath(host, remoteInstallDir, LANYD_READINESS_FILENAME))
  const read = `head -c ${LANYD_READINESS_MAX_BYTES + 1} ${file} 2>/dev/null`
  const pidFile = quotePosixShell(joinRemotePath(host, remoteInstallDir, LANYD_PID_FILENAME))
  const pidMachine = quotePosixShell(
    joinRemotePath(host, remoteInstallDir, LANYD_PID_MACHINE_FILENAME)
  )
  return [
    // Fail early only on proven exit from the launching machine; shared homes and unverified PIDs must keep waiting.
    `lanyd_launch_here() { lanyd_recorded=$(cat ${pidMachine} 2>/dev/null) && [ -n "$lanyd_recorded" ] && [ "$lanyd_recorded" = "$(${LANYD_LAUNCH_MACHINE_COMMAND} 2>/dev/null)" ]; };`,
    `lanyd_launch_exited() { lanyd_launch_here || return 1; pid=$(cat ${pidFile} 2>/dev/null); case "$pid" in "" | *[!0-9]*) return 1;; esac;`,
    `probe_error=$(LC_ALL=C kill -0 "$pid" 2>&1) || { case "$probe_error" in ${POSIX_NO_SUCH_PROCESS_CASE}) return 0;; esac; return 1; };`,
    // A zombie has exited too. /proc first (minimal distros ship no ps, #65477); ps on macOS. State follows the last ") ".
    'if lanyd_launch_stat=$(cat "/proc/$pid/stat" 2>/dev/null); then lanyd_launch_stat=${lanyd_launch_stat##*") "};',
    'else lanyd_launch_stat=$(ps -o stat= -p "$pid" 2>/dev/null) || lanyd_launch_stat=; fi;',
    'case "$lanyd_launch_stat" in Z*) return 0;; esac; return 1; };',
    // Probe fractional sleep once; POSIX hosts may support only integer seconds.
    'if sleep 0.05 2>/dev/null; then lanyd_readiness_wait_step=0.05; lanyd_readiness_full_every=5;',
    'else lanyd_readiness_wait_step=1; lanyd_readiness_full_every=1; fi;',
    // Bound elapsed time, not iterations: slow filesystem reads otherwise overrun the client exec deadline.
    `lanyd_readiness_wait_end=$(($(date +%s) + ${waitSeconds})); lanyd_readiness_polls=0;`,
    // Between full checks (every 0.25 s) only a builtin test watches for the file, so polling spawns nothing.
    `while :; do if [ -s ${file} ] || [ $((lanyd_readiness_polls % lanyd_readiness_full_every)) -eq 0 ]; then`,
    '[ "$(date +%s)" -lt "$lanyd_readiness_wait_end" ] || break;',
    `[ "$(${read} | wc -l)" -gt 0 ] && break;`,
    `[ "$(${read} | wc -c)" -gt ${LANYD_READINESS_MAX_BYTES} ] && break;`,
    `lanyd_launch_exited && { echo ${LANYD_LAUNCH_EXITED_MARKER}; break; };`,
    'fi; lanyd_readiness_polls=$((lanyd_readiness_polls + 1)); sleep "$lanyd_readiness_wait_step"; done;',
    `${read} || true`
  ].join(' ')
}

export function lanydReadinessWaitCommand(
  host: RemoteHostPlatform,
  remoteInstallDir: string,
  waitSeconds: number
): string {
  const seconds = Math.max(0, Math.min(LANYD_READINESS_WAIT_MAX_SECONDS, Math.ceil(waitSeconds)))
  if (!isWindowsRemoteHost(host)) {
    return posixReadinessWaitCommand(host, remoteInstallDir, seconds)
  }
  return lanydWindowsSlotOpCommand(host, remoteInstallDir, 'readiness-wait', [
    joinRemotePath(host, remoteInstallDir, LANYD_READINESS_FILENAME),
    String(LANYD_READINESS_MAX_BYTES),
    String(seconds)
  ])
}

export function parseLanydReadinessWaitOutput(
  host: RemoteHostPlatform,
  output: string
): LanydReadinessParse {
  return parseLanydReadinessOutput(
    isWindowsRemoteHost(host)
      ? (readLanydWindowsEncodedAnswer(output, LANYD_WINDOWS_READINESS_MARKER) ?? '')
      : withoutLaunchExitedMarker(output)
  )
}

export function lanydLaunchExitedDuringWait(host: RemoteHostPlatform, output: string): boolean {
  return !isWindowsRemoteHost(host) && output.startsWith(`${LANYD_LAUNCH_EXITED_MARKER}\n`)
}

function withoutLaunchExitedMarker(output: string): string {
  return output.startsWith(`${LANYD_LAUNCH_EXITED_MARKER}\n`)
    ? output.slice(LANYD_LAUNCH_EXITED_MARKER.length + 1)
    : output
}

export function readLanydReadinessNowCommand(
  host: RemoteHostPlatform,
  remoteInstallDir: string
): string {
  // Windows host wait with zero delay substitutes for the unavailable head command.
  return isWindowsRemoteHost(host)
    ? lanydReadinessWaitCommand(host, remoteInstallDir, 0)
    : readLanydReadinessCommand(host, remoteInstallDir)
}
