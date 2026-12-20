/** macOS pins Local Network attribution at spawn: SSH-launched terminals can lose LAN access after sshd-session exits (#25934; Apple TN3179). Record the nearest session plus start time and matching slot PID; preserve earlier attribution while a live terminal daemon survives lanyd restarts. */
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { joinRemotePath, type RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import { LANYD_PID_FILENAME } from './lanyd-remote-host-support'

export const LANYD_LAUNCH_SSH_SESSION_FILENAME = '.lanyd-launch-ssh-session'

const LOCAL_NETWORK_PRIVACY_MAJOR = 15
// Bounds the ancestor walk; real chains are a few processes deep.
const MAX_ANCESTOR_DEPTH = 32

export function recordsLanydLaunchSshSession(host: RemoteHostPlatform): boolean {
  return host.os === 'darwin'
}

/** Choose the nearest sshd ancestor, which exits with this session; a listener farther up would remain alive. */
export function lanydSshSessionAncestorShellFunction(): string {
  return (
    'lanyd_ssh_session() { lanyd_sp=$1; lanyd_si=0; ' +
    `while [ "$lanyd_si" -lt ${MAX_ANCESTOR_DEPTH} ]; do ` +
    'case "$lanyd_sp" in "" | *[!0-9]* | 0 | 1) return 1;; esac; ' +
    'lanyd_sc=$(ps -o comm= -p "$lanyd_sp" 2>/dev/null) || return 1; ' +
    'case "${lanyd_sc##*/}" in sshd*) ' +
    'lanyd_ss=$(ps -o lstart= -p "$lanyd_sp" 2>/dev/null) || return 1; ' +
    // Why unquoted: normalizes lstart's padding so a later read compares equal.
    'echo "$lanyd_sp" $lanyd_ss; return 0;; esac; ' +
    'lanyd_sp=$(ps -o ppid= -p "$lanyd_sp" 2>/dev/null | tr -d " "); ' +
    'lanyd_si=$((lanyd_si + 1)); done; return 1; };'
  )
}

/** Capture before detach without failing launch. */
export function captureLanydLaunchSshSessionCommand(): string {
  return (
    `${lanydSshSessionAncestorShellFunction()} ` +
    'lanyd_session=$(lanyd_ssh_session "$$" 2>/dev/null) || lanyd_session=;'
  )
}

function recordPath(host: RemoteHostPlatform, userDataDir: string): string {
  return quotePosixShell(joinRemotePath(host, userDataDir, LANYD_LAUNCH_SSH_SESSION_FILENAME))
}

/** Return 0 for this root's live daemon, 1 for absence, 2 for unreadable argv; PID files alone may name recycled processes. */
function liveDaemonShellFunction(host: RemoteHostPlatform, userDataDir: string): string {
  const daemonDir = quotePosixShell(joinRemotePath(host, userDataDir, 'daemon'))
  return (
    `lanyd_daemon_live() { lanyd_ddir=${daemonDir}; for lanyd_df in "$lanyd_ddir"/daemon-v*.pid; do ` +
    '[ -f "$lanyd_df" ] || continue; ' +
    'lanyd_dp=$(sed -n \'s/.*"pid":\\([0-9][0-9]*\\).*/\\1/p\' "$lanyd_df" | head -n 1); ' +
    '[ -n "$lanyd_dp" ] || continue; ' +
    'kill -0 "$lanyd_dp" 2>/dev/null || continue; ' +
    'lanyd_da=$(ps -o args= -p "$lanyd_dp" 2>/dev/null); [ -n "$lanyd_da" ] || return 2; ' +
    'case "$lanyd_da" in *daemon-entry*"$lanyd_ddir"* | *"$lanyd_ddir"*daemon-entry*) return 0;; esac; ' +
    'done; return 1; };'
  )
}

/** After recording $!, preserve the live daemon's earlier session; otherwise record this launch's session. */
export function writeLanydLaunchSshSessionCommand(
  host: RemoteHostPlatform,
  userDataDir: string
): string {
  const file = recordPath(host, userDataDir)
  return (
    // First-deploy detach may run before lanyd creates its data root.
    `{ lanyd_bg=$!; ( umask 077; mkdir -p ${quotePosixShell(userDataDir)} ); ` +
    `${liveDaemonShellFunction(host, userDataDir)} ` +
    'lanyd_daemon_live; lanyd_dl=$?; ' +
    'if [ "$lanyd_dl" = 0 ]; then ' +
    `lanyd_prev=$(cat ${file}); rm -f ${file}; set -- $lanyd_prev; ` +
    `[ "$#" -lt 3 ] || { shift; ( umask 077; echo "$lanyd_bg" "$@" > ${file} ); }; ` +
    // Unreadable daemon identity leaves attribution unknown, never assigned to this launch.
    `elif [ "$lanyd_dl" = 2 ]; then rm -f ${file}; ` +
    `else rm -f ${file}; [ -z "$lanyd_session" ] || ` +
    `( umask 077; echo "$lanyd_bg" $lanyd_session > ${file} ); fi; :; } 2>/dev/null`
  )
}

export function lanydLaunchSshSessionProbeCommand(
  host: RemoteHostPlatform,
  remoteInstallDir: string,
  userDataDir: string
): string {
  const file = recordPath(host, userDataDir)
  const pidFile = quotePosixShell(joinRemotePath(host, remoteInstallDir, LANYD_PID_FILENAME))
  return [
    'lanyd_mac=$(sw_vers -productVersion 2>/dev/null) || { echo NOT_APPLICABLE; exit 0; };',
    'lanyd_major=${lanyd_mac%%.*};',
    'case "$lanyd_major" in "" | *[!0-9]*) echo UNVERIFIABLE; exit 0;; esac;',
    `[ "$lanyd_major" -ge ${LOCAL_NETWORK_PRIVACY_MAJOR} ] || { echo NOT_APPLICABLE; exit 0; };`,
    `lanyd_rec=$(cat ${file} 2>/dev/null) || { echo NOT_RECORDED; exit 0; };`,
    `lanyd_pid=$(cat ${pidFile} 2>/dev/null);`,
    'set -- $lanyd_rec;',
    'case "$1:$2" in *[!0-9:]* | :* | *:) echo NOT_RECORDED; exit 0;; esac;',
    '[ "$1" = "$lanyd_pid" ] || { echo NOT_RECORDED; exit 0; };',
    'lanyd_sshd=$2; shift 2; lanyd_want=$*;',
    // A ps that can't list this shell can't prove another process absent.
    'ps -o pid= -p "$$" >/dev/null 2>&1 || { echo UNVERIFIABLE; exit 0; };',
    'lanyd_now=$(ps -o lstart= -p "$lanyd_sshd" 2>/dev/null); lanyd_now=$(echo $lanyd_now);',
    // A reused PID with another start time is a different process: the session is gone.
    'if [ -z "$lanyd_now" ] || [ "$lanyd_now" != "$lanyd_want" ]; then echo EXITED; else echo LIVE; fi'
  ].join(' ')
}

/** `not-recorded` covers older launches and clients: the condition is unknown, never assumed. */
export type LanydLaunchSshSession =
  | 'live'
  | 'exited'
  | 'unverifiable'
  | 'not-recorded'
  | 'not-applicable'

export function parseLanydLaunchSshSession(output: string): LanydLaunchSshSession {
  switch (output.trim().split('\n').pop()?.trim() ?? '') {
    case 'LIVE':
      return 'live'
    case 'EXITED':
      return 'exited'
    case 'NOT_RECORDED':
      return 'not-recorded'
    case 'NOT_APPLICABLE':
      return 'not-applicable'
    default:
      return 'unverifiable'
  }
}
