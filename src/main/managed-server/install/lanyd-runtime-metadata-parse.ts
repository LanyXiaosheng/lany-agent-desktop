import {
  findTransport,
  PRIMARY_RUNTIME_METADATA_FILE,
  type RuntimeMetadata
} from '../../../shared/remote-runtime/bootstrap/runtime-bootstrap'
import {
  LANYD_LAUNCHER_FILENAME,
  LANYD_SERVER_ENTRY_FILENAME
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { LANYD_STANDALONE_POSIX_EXECUTABLE } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-executable'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { LANYD_LOCK_FILE_NAME } from '../../lanyd/instance-lock/lanyd-instance-lock'
import { joinRemotePath, type RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import {
  LANYD_PID_FILENAME,
  posixProcessAliveShellFunction,
  posixProcessArgsShellFunction
} from './lanyd-remote-host-support'
import {
  LANYD_LAUNCH_REUSED_MARKER,
  posixLaunchBootIdentityAssignment,
  posixMachineIdAssignment,
  posixSlotServerArgsMatchShellFunction,
  writeLanydPidAtomicallyCommand
} from './lanyd-remote-pid-marker'

export const LANYD_RUNTIME_METADATA_MAX_BYTES = 64 * 1024

export function parseEndpointPort(
  endpoint: string | null | undefined,
  options: { websocketOnly?: boolean } = {}
): number | null {
  if (!endpoint) {
    return null
  }
  try {
    const url = new URL(endpoint)
    const isWs = url.protocol === 'ws:' || url.protocol === 'wss:'
    const isHttp = url.protocol === 'http:' || url.protocol === 'https:'
    if (!isWs && (options.websocketOnly || !isHttp)) {
      return null
    }
    const port = url.port
      ? Number(url.port)
      : url.protocol === 'ws:' || url.protocol === 'http:'
        ? 80
        : 443
    return Number.isInteger(port) && port > 0 && port <= 65_535 ? port : null
  } catch {
    return null
  }
}

function isTransportEntry(value: unknown): value is RuntimeMetadata['transports'][number] {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'kind' in value &&
    typeof value.kind === 'string' &&
    'endpoint' in value &&
    typeof value.endpoint === 'string'
  )
}

function isRuntimeMetadataRecord(value: unknown): value is RuntimeMetadata {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  if (!('pid' in value) || typeof value.pid !== 'number') {
    return false
  }
  if ('transports' in value && value.transports !== undefined) {
    return Array.isArray(value.transports) && value.transports.every(isTransportEntry)
  }
  return 'transport' in value && isTransportEntry(value.transport)
}

/** Extracts a runtime's pid, runtimeId, and websocket port from `lany-runtime.json`. */
export function parseLanydRuntimeMetadataEndpoint(
  raw: string,
  expectedRuntimeId?: string | null
): { pid: number; port: number; runtimeId: string | null } | null {
  if (!raw.trim() || Buffer.byteLength(raw, 'utf8') > LANYD_RUNTIME_METADATA_MAX_BYTES) {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRuntimeMetadataRecord(parsed) || !Number.isSafeInteger(parsed.pid) || parsed.pid <= 0) {
    return null
  }
  const runtimeId =
    typeof parsed.runtimeId === 'string' && parsed.runtimeId ? parsed.runtimeId : null
  if (expectedRuntimeId && runtimeId !== expectedRuntimeId) {
    return null
  }
  const ws = findTransport(parsed, 'websocket')
  const port = parseEndpointPort(ws?.endpoint, { websocketOnly: true })
  return port === null ? null : { pid: parsed.pid, port, runtimeId }
}

export function parseLaunchMarkerPid(output: string, marker: string): number | null {
  const lines = output.split(/\r?\n/u).map((line) => line.trim())
  const idx = lines.lastIndexOf(marker)
  if (idx === -1) {
    return null
  }
  const next = lines[idx + 1] ?? ''
  if (!/^[1-9]\d*$/u.test(next)) {
    return null
  }
  const pid = Number(next)
  return Number.isSafeInteger(pid) ? pid : null
}

export function parseReusedIncumbentPid(output: string): number | null {
  return parseLaunchMarkerPid(output, LANYD_LAUNCH_REUSED_MARKER)
}

/** Shell fragment verifying that `lanyd_mm` (metadata mtime) and `lanyd.lock` match the current incarnation of `pidExpr`. */
export function posixMetadataIncarnationCheckShell(
  host: RemoteHostPlatform,
  pidExpr: string,
  lockPath: string
): string {
  return host.os === 'darwin'
    ? `lanyd_ls=$(TZ=UTC LC_ALL=C ps -o lstart= -p ${pidExpr} 2>/dev/null | sed 's/^ *//; s/  */ /g'); ` +
        'lanyd_psec=$(TZ=UTC LC_ALL=C date -j -f "%a %b %e %T %Y" "$lanyd_ls" +%s 2>/dev/null); ' +
        'case "$lanyd_mm:$lanyd_psec" in [0-9]*:[0-9]*) [ "$lanyd_mm" -ge "$((lanyd_psec - 1))" ] || exit 0 ;; *) exit 0 ;; esac; ' +
        `if [ -e ${lockPath} ]; then lanyd_lkp=$(sed -n 's/.*"pid"[[:space:]]*:[[:space:]]*\\([1-9][0-9]*\\).*/\\1/p' ${lockPath} 2>/dev/null | head -n 1); [ "$lanyd_lkp" = ${pidExpr} ] || exit 0; fi;`
    : 'lanyd_bt=$(while read -r lanyd_k lanyd_v _; do [ "$lanyd_k" = "btime" ] && { printf "%s" "$lanyd_v"; break; }; done < /proc/stat 2>/dev/null); ' +
        `lanyd_pt=$(lanyd_ps=$(cat "/proc/${pidExpr.replace(/^"|"$/gu, '')}/stat" 2>/dev/null) && printf "%s\\n" "\${lanyd_ps##*") "}" | { read -r _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ lanyd_p20 _ && printf "%s" "$lanyd_p20"; }); ` +
        'lanyd_hz=$(getconf CLK_TCK 2>/dev/null); case "$lanyd_hz" in "" | 0* | *[!0-9]*) lanyd_hz=100 ;; esac; ' +
        'case "$lanyd_mm:$lanyd_bt:$lanyd_pt" in [0-9]*:[0-9]*:[0-9]*) lanyd_psec=$((lanyd_bt + lanyd_pt / lanyd_hz)); [ "$lanyd_mm" -ge "$((lanyd_psec - 1))" ] || exit 0 ;; *) exit 0 ;; esac; ' +
        `if [ -e ${lockPath} ]; then ` +
        `lanyd_lkp=$(sed -n 's/.*"pid"[[:space:]]*:[[:space:]]*\\([1-9][0-9]*\\).*/\\1/p' ${lockPath} 2>/dev/null | head -n 1); [ "$lanyd_lkp" = ${pidExpr} ] || exit 0; ` +
        `lanyd_lkt=$(sed -n 's/.*"linuxStartTicks"[[:space:]]*:[[:space:]]*"\\([0-9]*\\)".*/\\1/p' ${lockPath} 2>/dev/null | head -n 1); [ -z "$lanyd_lkt" ] || [ "$lanyd_lkt" = "$lanyd_pt" ] || exit 0; ` +
        `lanyd_lkb=$(sed -n 's/.*"bootId"[[:space:]]*:[[:space:]]*"\\([^"]*\\)".*/\\1/p' ${lockPath} 2>/dev/null | head -n 1); lanyd_cb=$(cat /proc/sys/kernel/random/boot_id 2>/dev/null); [ -z "$lanyd_lkb" ] || { [ -n "$lanyd_cb" ] && [ "$lanyd_lkb" = "$lanyd_cb" ]; } || exit 0; ` +
        `lanyd_lkn=$(sed -n 's/.*"linuxPidNs"[[:space:]]*:[[:space:]]*"\\([^"]*\\)".*/\\1/p' ${lockPath} 2>/dev/null | head -n 1); lanyd_cn=$(readlink /proc/self/ns/pid 2>/dev/null); lanyd_cn=\${lanyd_cn#*:}; [ -z "$lanyd_lkn" ] || { [ -n "$lanyd_cn" ] && [ "$lanyd_lkn" = "$lanyd_cn" ]; } || exit 0; fi;`
}

/** Reads `lany-runtime.json` only after proving `pid` is a live server for this slot and its current incarnation owns the metadata snapshot. */
export function posixLiveSlotMetadataCommand(input: {
  host: RemoteHostPlatform
  userDataDir: string
  remoteInstallDir: string
  pid: number
  legacyNodePath?: string
}): string {
  const metadataPath = quotePosixShell(
    joinRemotePath(input.host, input.userDataDir, PRIMARY_RUNTIME_METADATA_FILE)
  )
  const lockPath = quotePosixShell(
    joinRemotePath(input.host, input.userDataDir, LANYD_LOCK_FILE_NAME)
  )
  const launcher = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, LANYD_LAUNCHER_FILENAME)
  )
  const server = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, LANYD_SERVER_ENTRY_FILENAME)
  )
  const standalone = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, LANYD_STANDALONE_POSIX_EXECUTABLE)
  )
  const statStampExpr =
    input.host.os === 'darwin'
      ? `stat -f "%m:%i" ${metadataPath} 2>/dev/null`
      : `stat -c "%Y:%i" ${metadataPath} 2>/dev/null`
  const pid = String(input.pid)
  return [
    `[ -r ${metadataPath} ] || exit 0;`,
    `lanyd_st1=$(${statStampExpr}); [ -n "$lanyd_st1" ] || exit 0;`,
    `lanyd_raw=$(head -c ${LANYD_RUNTIME_METADATA_MAX_BYTES + 1} ${metadataPath} 2>/dev/null) || exit 0;`,
    `lanyd_st2=$(${statStampExpr}); [ "$lanyd_st1" = "$lanyd_st2" ] || exit 0;`,
    'lanyd_mm=${lanyd_st1%%:*};',
    posixProcessAliveShellFunction(),
    posixProcessArgsShellFunction(),
    `lanyd_launcher=${launcher}; lanyd_server=${server}; lanyd_standalone=${standalone}; lanyd_legacy_rt=${quotePosixShell(input.legacyNodePath ?? '')};`,
    posixSlotServerArgsMatchShellFunction(),
    `lanyd_alive ${pid} && lanyd_ma=$(lanyd_args ${pid}) && lanyd_matches_args "$lanyd_ma" || exit 0;`,
    posixMetadataIncarnationCheckShell(input.host, pid, lockPath),
    'printf "%s\\n" "$lanyd_raw"'
  ].join(' ')
}

/** Repairs a missing/stale `.lanyd-pid` while holding the slot launch mutex and revalidating ownership. */
export function posixRepairVerifiedSlotPidCommand(input: {
  host: RemoteHostPlatform
  userDataDir: string
  remoteInstallDir: string
  pid: number
  runtimeId: string
  legacyNodePath?: string
}): string {
  const pidPath = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, LANYD_PID_FILENAME)
  )
  const metadataPath = quotePosixShell(
    joinRemotePath(input.host, input.userDataDir, PRIMARY_RUNTIME_METADATA_FILE)
  )
  const lockBase = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, '.lanyd-launch.lock')
  )
  const launcher = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, LANYD_LAUNCHER_FILENAME)
  )
  const server = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, LANYD_SERVER_ENTRY_FILENAME)
  )
  const standalone = quotePosixShell(
    joinRemotePath(input.host, input.remoteInstallDir, LANYD_STANDALONE_POSIX_EXECUTABLE)
  )
  const pid = String(input.pid)
  return [
    `lanyd_pid=${pidPath}; lanyd_llock=${lockBase}; lanyd_ldir="$lanyd_llock.d";`,
    `[ "$(cat "$lanyd_pid" 2>/dev/null)" = ${pid} ] && exit 0;`,
    posixProcessAliveShellFunction(),
    posixProcessArgsShellFunction(),
    `lanyd_launcher=${launcher}; lanyd_server=${server}; lanyd_standalone=${standalone}; lanyd_legacy_rt=${quotePosixShell(input.legacyNodePath ?? '')};`,
    posixSlotServerArgsMatchShellFunction(),
    `${posixLaunchBootIdentityAssignment(input.host)} lanyd_lnode=$(uname -n 2>/dev/null || :);`,
    posixMachineIdAssignment(input.host),
    'lanyd_lid=${lanyd_lmid:-$lanyd_lnode};',
    'lanyd_self_start=$(if lanyd_ps=$(cat "/proc/$$/stat" 2>/dev/null); then printf "%s\\n" "${lanyd_ps##*") "}" | { read -r _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ lanyd_p20 _ && printf "%s" "$lanyd_p20"; }; else TZ=UTC LC_ALL=C ps -o lstart= -p "$$" 2>/dev/null; fi);',
    'lanyd_otag=$(printf "%s" "${lanyd_lid:-local}_${lanyd_lboot:-noboot}" | tr -c "A-Za-z0-9_-" "_");',
    'lanyd_ofile="owner.r_${lanyd_otag}.$$"; lanyd_ltmp="$lanyd_llock.rtmp.${lanyd_otag}.$$"; lanyd_lheld=0; lanyd_flk=;',
    'trap \'rm -f "$lanyd_ltmp" 2>/dev/null; if [ "$lanyd_lheld" = 1 ]; then rm -f "$lanyd_ldir/$lanyd_ofile" 2>/dev/null; rmdir "$lanyd_ldir" 2>/dev/null; fi; exec 9>&- 2>/dev/null\' EXIT;',
    ...(input.host.os === 'darwin'
      ? []
      : [
          'if command -v flock >/dev/null 2>&1 && { command exec 9>>"$lanyd_llock.flk"; } 2>/dev/null; then lanyd_fe=$(LC_ALL=C flock -x -n 9 2>&1); lanyd_fr=$?; if [ "$lanyd_fr" -eq 0 ]; then lanyd_flk=flock; elif [ "$lanyd_fr" -eq 1 ] && [ -z "$lanyd_fe" ]; then exit 0; else exec 9>&-; fi; fi;'
        ]),
    'if mkdir "$lanyd_ldir" 2>/dev/null; then',
    'if ( umask 077; printf "%s\\n%s\\n%s\\n%s\\n" "$lanyd_lboot" "$lanyd_self_start" "$lanyd_lid" "$lanyd_flk" > "$lanyd_ltmp" ) 2>/dev/null && { ln "$lanyd_ltmp" "$lanyd_ldir/$lanyd_ofile" 2>/dev/null || { [ ! -e "$lanyd_ldir/$lanyd_ofile" ] && command mv "$lanyd_ltmp" "$lanyd_ldir/$lanyd_ofile" 2>/dev/null; }; }; then',
    'rm -f "$lanyd_ltmp" 2>/dev/null; lanyd_oc=$(ls -1 "$lanyd_ldir" 2>/dev/null | grep -c "^owner\\.");',
    'if [ "${lanyd_oc:-0}" -eq 1 ] && [ -e "$lanyd_ldir/$lanyd_ofile" ]; then lanyd_lheld=1;',
    `lanyd_rpb=$(head -n 1 "$lanyd_pid-boot" 2>/dev/null); lanyd_rm=$(head -c ${LANYD_RUNTIME_METADATA_MAX_BYTES + 1} ${metadataPath} 2>/dev/null);`,
    'lanyd_rm_pid=$(printf "%s\\n" "$lanyd_rm" | sed -n \'s/.*"pid"[[:space:]]*:[[:space:]]*\\([1-9][0-9]*\\).*/\\1/p\' | head -n 1);',
    `if [ "$(cat "$lanyd_pid" 2>/dev/null)" != ${pid} ] && { [ -z "$lanyd_rpb" ] || [ "$lanyd_rpb" = "$lanyd_lboot" ]; } && [ "$lanyd_rm_pid" = ${pid} ] && printf "%s\\n" "$lanyd_rm" | grep -qF ${quotePosixShell(`"${input.runtimeId}"`)} && lanyd_alive ${pid} && lanyd_ma=$(lanyd_args ${pid}) && lanyd_matches_args "$lanyd_ma"; then`,
    `( umask 077; ${writeLanydPidAtomicallyCommand(pid, '$lanyd_pid')} ); fi;`,
    'else rm -f "$lanyd_ldir/$lanyd_ofile" 2>/dev/null; rmdir "$lanyd_ldir" 2>/dev/null; fi;',
    'else rm -f "$lanyd_ltmp" 2>/dev/null; rmdir "$lanyd_ldir" 2>/dev/null; fi; fi'
  ].join(' ')
}
