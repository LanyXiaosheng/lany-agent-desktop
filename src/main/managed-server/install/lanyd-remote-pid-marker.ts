import { LANYD_BUN_RUNTIME_FILENAME } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { PRIMARY_RUNTIME_METADATA_FILE } from '../../../shared/remote-runtime/bootstrap/runtime-bootstrap'
import { E2EE_KEYPAIR_FILENAME } from '../../../shared/remote-runtime/host-store/runtime-e2ee-keypair-file'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import type { RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import { LANYD_LOCK_FILE_NAME } from '../../lanyd/instance-lock/lanyd-instance-lock'
import { HOST_INSTALLATION_FILENAME } from '../../runtime/hosts/platform-probe/host-descriptor'
import { DEVICE_REGISTRY_FILENAME } from '../../runtime/rpc/server/pairing/mobile-pairing-files'
import {
  LANYD_LAUNCH_MACHINE_COMMAND,
  LANYD_PID_FILENAME,
  LANYD_PID_MACHINE_FILENAME,
  LANYD_READINESS_MAX_BYTES,
  POSIX_NO_SUCH_PROCESS_CASE,
  posixProcessAliveShellFunction,
  posixProcessArgsShellFunction
} from './lanyd-remote-host-support'
import { posixCurrentBootIdentityAssignment } from './remote-install-lock-boot-identity'
import { posixEndedPidNamespaceShellFunction } from './lanyd-ended-pid-namespace-shell'

// A slot's PID marker can be empty or garbled after a crash; these shell pieces write it safely and judge it fail-closed (#51014).

/** Shell that records `value` at `path` via temp file and rename, so an interrupted write leaves no empty marker. */
export function writeLanydPidAtomicallyCommand(value: string, path: string): string {
  return `{ echo ${value} > "${path}.tmp.$$" && mv -f "${path}.tmp.$$" "${path}" || { rm -f "${path}.tmp.$$"; false; }; }`
}

/** Defines `lanyd_slot_busy L S [B]` (0 another process's argv names an entry, 1 none, 2 unprovable) and `lanyd_unnamed`. */
export function posixSlotProcessScanShellFunction(): string {
  // The glob expands before this shell forks a reader, so only $$ and $PPID can be the probe.
  // A listed process whose argv cannot be read may run the slot, so it is unprovable, not absent.
  const viaProc =
    'for lanyd_sp in /proc/[0-9]*; do lanyd_sp=${lanyd_sp#/proc/}; ' +
    '{ [ "$lanyd_sp" = "$$" ] || [ "$lanyd_sp" = "$PPID" ]; } && continue; ' +
    'lanyd_sa=$(tr "\\000" " " 2>/dev/null < "/proc/$lanyd_sp/cmdline") || ' +
    '{ [ -e "/proc/$lanyd_sp" ] && return 2; continue; }; ' +
    'case "$lanyd_sa" in *"$1"* | *"$2"*) return 0;; esac; ' +
    // Standalone Bun slots also run BUN_BE_BUN children (detached PTY daemon, CLI); match the server flag.
    'if [ -n "$3" ]; then case "$lanyd_sa" in *"$3 --json"*) return 0;; esac; fi; done; return 1;'
  // A subshell that has not exec'd ps yet carries this shell's argv, so skip this shell's children.
  // The match is printed, not exited on, so no shell's last-pipeline-stage semantics matter.
  const viaPs =
    'lanyd_sl=$(ps -A -ww -o pid= -o ppid= -o args= 2>/dev/null) && [ -n "$lanyd_sl" ] || return 2; ' +
    'lanyd_sm=$(printf "%s\\n" "$lanyd_sl" | while read -r lanyd_sp lanyd_spp lanyd_sa; do ' +
    '{ [ "$lanyd_sp" = "$$" ] || [ "$lanyd_sp" = "$PPID" ] || [ "$lanyd_spp" = "$$" ]; } && continue; ' +
    // The leading "(" keeps older bash parsers from closing $( at the pattern's ")".
    'case "$lanyd_sa" in (*"$1"* | *"$2"*) echo busy; break;; esac; ' +
    'if [ -n "$3" ]; then case "$lanyd_sa" in (*"$3 --json"*) echo busy; break;; esac; fi; done); ' +
    '[ -n "$lanyd_sm" ] && return 0; return 1;'
  return (
    `lanyd_slot_busy() { if [ -r /proc/self/cmdline ]; then ${viaProc} fi; ${viaPs} }; ` +
    // A marker naming no PID is stale only when no process runs this slot.
    'lanyd_unnamed() { lanyd_slot_busy "$lanyd_launcher" "$lanyd_server" "$lanyd_standalone"; ' +
    'case $? in 1) echo DEAD;; *) echo UNKNOWN;; esac; };'
  )
}

/** Marker line printed before the incumbent PID when a launch reuses an already-running slot process (#59592). */
export const LANYD_LAUNCH_REUSED_MARKER = 'LANYD_LAUNCH_REUSED'
/** Marker line printed before exiting nonzero when the launch guard aborts before spawning any process (#59592). */
export const LANYD_LAUNCH_BLOCKED_MARKER = 'LANYD_LAUNCH_BLOCKED'
/** Marker line printed immediately after this launch attempt spawns a candidate process (#59592). */
export const LANYD_LAUNCH_SPAWNED_MARKER = 'LANYD_LAUNCH_SPAWNED'

/** Defines `lanyd_matches_args ARGS` verifying strict server argv boundaries (never shells or probes mentioning the path). */
export function posixSlotServerArgsMatchShellFunction(): string {
  return (
    'lanyd_matches_args() { lanyd_s=$1; ' +
    'while :; do case "$lanyd_s" in " "* | "\t"*) lanyd_s=${lanyd_s#?} ;; *) break ;; esac; done; ' +
    '[ -n "$lanyd_s" ] || return 1; ' +
    'for lanyd_f in --json --bind --port; do ' +
    'case "$lanyd_s" in "$lanyd_standalone $lanyd_f" | "$lanyd_standalone $lanyd_f "*) return 0 ;; esac; done; ' +
    'lanyd_pre=; ' +
    'for lanyd_e in "$lanyd_launcher" "$lanyd_server"; do for lanyd_f in --json --bind --port; do ' +
    'case "$lanyd_s" in *" $lanyd_e $lanyd_f" | *" $lanyd_e $lanyd_f "*) lanyd_pre=${lanyd_s%%" $lanyd_e $lanyd_f"*}; break 2 ;; esac; done; done; ' +
    '[ -n "$lanyd_pre" ] || return 1; ' +
    // Strip trailing runtime --flags from the end so paths containing " -- " (e.g. "/home/dev -- work/.../node") stay intact.
    'lanyd_rt=$lanyd_pre; while :; do case "$lanyd_rt" in ' +
    '*" --"*) lanyd_tail=${lanyd_rt##*" "}; case "$lanyd_tail" in ' +
    '--*) case "$lanyd_tail" in */* | *\'"\'* | *"\'"* | *";"* | *"*"* | *"?"* | *"["*) break ;; ' +
    '*) lanyd_rt=${lanyd_rt%" $lanyd_tail"} ;; esac ;; *) break ;; esac ;; *) break ;; esac; done; ' +
    'case "$lanyd_rt" in "") return 1 ;; /*) [ -x "$lanyd_rt" ] || case "$lanyd_rt" in *\'"\'* | *";"* | *"|"* | *"&"* | *" -"* | *" /"*) return 1 ;; esac ;; *" "* | *"\t"*) return 1 ;; esac; ' +
    'if { [ -n "${lanyd_runtime:-}" ] && [ "$lanyd_rt" = "$lanyd_runtime" ]; } || { [ -n "${lanyd_legacy_rt:-}" ] && [ "$lanyd_rt" = "$lanyd_legacy_rt" ]; }; then return 0; fi; ' +
    `case "\${lanyd_rt##*/}" in node | node[0-9.]* | nodejs | bun | bun[0-9.]* | ${LANYD_BUN_RUNTIME_FILENAME} | electron) return 0;; *) return 1;; esac; };`
  )
}

/** Defines `lanyd_slot_live_pid` (0 found in `lanyd_live_pid`, 1 confirmed none, 2 discovery unavailable/inconclusive/foreign-UID). */
export function posixSlotLivePidShellFunction(): string {
  // Under hidepid=1 or shared hosts only processes whose UID can own this slot (or unverifiable UID) make unreadable /proc cmdline inconclusive.
  const procOwnFn =
    'lanyd_proc_own() { lanyd_pid_state "$1"; [ $? -ne 1 ] || return 1; lanyd_puid=$(stat -c %u "/proc/$1" 2>/dev/null); ' +
    '[ -z "$lanyd_puid" ] || [ -z "$lanyd_suid" ] || [ "$lanyd_puid" = "$lanyd_suid" ] || { [ -n "$lanyd_puid_pid" ] && [ "$lanyd_puid" = "$lanyd_puid_pid" ]; }; }; '
  // Prefer one `ps` snapshot (O(1) spawns on busy hosts), falling back to raw /proc if `ps` truncates argv despite -ww, and checking raw /proc cmdline for Unicode paths (#65477).
  const viaPs =
    'lanyd_sl=$(ps -A -ww -o pid= -o ppid= -o args= 2>/dev/null) || lanyd_sl=; ' +
    'if [ -n "$lanyd_sl" ] && [ -r "/proc/$$/cmdline" ]; then lanyd_scl=$(tr "\\000" " " 2>/dev/null < "/proc/$$/cmdline"); lanyd_sps=$(ps -ww -o args= -p "$$" 2>/dev/null); [ "${#lanyd_sps}" -lt "$(( ${#lanyd_scl} - 4 ))" ] && lanyd_sl=; fi; ' +
    'if [ -n "$lanyd_sl" ]; then ' +
    'lanyd_ps_res=$(printf "%s\\n" "$lanyd_sl" | { lanyd_ps_hit=0; while read -r lanyd_sp lanyd_spp lanyd_sa; do ' +
    '{ [ "$lanyd_sp" = "$$" ] || [ "$lanyd_sp" = "$PPID" ] || [ "$lanyd_spp" = "$$" ]; } && continue; ' +
    'if lanyd_matches_args "$lanyd_sa"; then ' +
    'lanyd_pid_state "$lanyd_sp"; case $? in (0) printf "PID:%s\\n" "$lanyd_sp"; lanyd_ps_hit=1; break;; (2) printf "UNK\\n"; lanyd_ps_hit=1; break;; esac; fi; ' +
    'case "$lanyd_sa" in (\\[?*) if [ -e "/proc/$lanyd_sp" ] && [ ! -r "/proc/$lanyd_sp/cmdline" ] && lanyd_proc_own "$lanyd_sp"; then printf "UNK\\n"; lanyd_ps_hit=1; break; fi ;; (*"lanyd.js"* | *"lanyd-server.js"* | *"/lanyd --"*) ' +
    'if [ -r "/proc/$lanyd_sp/cmdline" ]; then ' +
    'if lanyd_raw=$(tr "\\000" " " 2>/dev/null < "/proc/$lanyd_sp/cmdline"); then ' +
    'if lanyd_matches_args "$lanyd_raw"; then lanyd_pid_state "$lanyd_sp"; case $? in (0) printf "PID:%s\\n" "$lanyd_sp"; lanyd_ps_hit=1; break;; (2) printf "UNK\\n"; lanyd_ps_hit=1; break;; esac; fi; ' +
    'elif [ -e "/proc/$lanyd_sp" ] && lanyd_proc_own "$lanyd_sp"; then printf "UNK\\n"; lanyd_ps_hit=1; break; fi; ' +
    'elif [ -e "/proc/$lanyd_sp" ] && [ -r /proc/self/cmdline ] && lanyd_proc_own "$lanyd_sp"; then printf "UNK\\n"; lanyd_ps_hit=1; break; fi;; esac; done; [ "$lanyd_ps_hit" = 0 ] && printf "NONE\\n"; }); ' +
    'case "$lanyd_ps_res" in PID:*) lanyd_live_pid=${lanyd_ps_res#PID:}; return 0;; NONE) return 1;; *) return 2;; esac; fi; '
  const viaProc =
    '[ -r /proc/self/cmdline ] || return 2; ' +
    'lanyd_unreadable=0; ' +
    'for lanyd_sp in /proc/[0-9]*; do lanyd_sp=${lanyd_sp#/proc/}; ' +
    '{ [ "$lanyd_sp" = "$$" ] || [ "$lanyd_sp" = "$PPID" ]; } && continue; ' +
    'lanyd_sa=$(tr "\\000" " " 2>/dev/null < "/proc/$lanyd_sp/cmdline") || lanyd_sa=$(tr "\\000" " " 2>/dev/null < "/proc/$lanyd_sp/cmdline") || { lanyd_proc_own "$lanyd_sp" && lanyd_unreadable=1; continue; }; ' +
    'if lanyd_matches_args "$lanyd_sa"; then lanyd_pid_state "$lanyd_sp"; case $? in 0) lanyd_live_pid=$lanyd_sp; return 0;; 2) return 2;; esac; fi; done; ' +
    '[ "$lanyd_unreadable" = 1 ] && return 2; return 1;'
  return `${procOwnFn}lanyd_slot_live_pid() { lanyd_live_pid=; if [ -r /proc/self/cmdline ]; then lanyd_suid=$(stat -c %u "$lanyd_ldir" 2>/dev/null || id -u 2>/dev/null); lanyd_puid_pid=$(stat -c %u "$lanyd_pid" 2>/dev/null); fi; ${viaPs}${viaProc} };`
}

/** Assigns `lanyd_lboot` (boot + PID-namespace identity) and `lanyd_pns` (Linux PID-ns inode) consistently across mutex holders. */
export function posixLaunchBootIdentityAssignment(host: RemoteHostPlatform): string {
  const pidNs =
    host.os === 'darwin'
      ? 'lanyd_pns=;'
      : 'lanyd_pns=$(readlink /proc/self/ns/pid 2>/dev/null); lanyd_pns=${lanyd_pns#*:}; ' +
        'if [ -z "$lanyd_lboot" ] && [ -n "$kernel_boot_id" ] && [ -n "$lanyd_pns" ]; then lanyd_lboot="linux:$kernel_boot_id:/$lanyd_pns"; ' +
        'elif [ -n "$lanyd_lboot" ] && [ -n "$lanyd_pns" ]; then case "$lanyd_lboot" in *:*:*) lanyd_lboot="$lanyd_lboot/$lanyd_pns" ;; *:*) lanyd_lboot="$lanyd_lboot:$lanyd_pns" ;; esac; fi;'
  return `${posixCurrentBootIdentityAssignment(host, 'lanyd_lboot')} ${pidNs}`
}

/** Assigns validated persistent `lanyd_lmid` matching `profileStateAccessMachineIdentity()` (rejecting all-zero placeholders). */
export function posixMachineIdAssignment(host: RemoteHostPlatform): string {
  return host.os === 'darwin'
    ? 'lanyd_lmid=$(ioreg -rd1 -c IOPlatformExpertDevice 2>/dev/null | sed -n \'s/.*"IOPlatformUUID" = "\\([^"]*\\)".*/\\1/p\' | head -n 1 | tr "A-Z" "a-z"); case "$lanyd_lmid" in *[!0-9a-f-]* | 00000000-0000-0000-0000-000000000000) lanyd_lmid= ;; ????????-????-????-????-????????????) ;; *) lanyd_lmid= ;; esac;'
    : 'lanyd_lmid=$(cat /etc/machine-id 2>/dev/null || cat /var/lib/dbus/machine-id 2>/dev/null || :); lanyd_lmid=$(printf "%s" "$lanyd_lmid" | tr "A-Z" "a-z"); case "$lanyd_lmid" in *[!0-9a-f]* | 00000000000000000000000000000000) lanyd_lmid= ;; ????????????????????????????????) ;; *) lanyd_lmid= ;; esac;'
}

/** Per-slot mutex + live-incumbent guard so duplicate/concurrent launches never clobber live markers (#59592). */
export function posixSlotLaunchGuardCommands(args: {
  host: RemoteHostPlatform
  lockPath: string
  pidFile: string
  readinessFile: string
  slotBootTag: string
  crossNsProbe: string
  launcher: string
  server: string
  standalone: string
  legacyNodePath?: string
}): string[] {
  const machineIdAssignment = posixMachineIdAssignment(args.host)
  const dataRootOwnedCheck =
    // Prove userDataDir belongs to this host/launch before treating REFUSED or CLEAN probes as exit evidence.
    'lanyd_data_root_owned=0; if [ "$lanyd_is_local_fs" = 1 ] || [ "$lanyd_same_machine" = 1 ]; then ' +
    'if [ -n "$lanyd_pb" ]; then [ "$(cat "$lanyd_data_boot" 2>/dev/null)" = "$lanyd_pb" ] && lanyd_data_root_owned=1; ' +
    'elif [ "$lanyd_is_local_fs" = 1 ]; then lanyd_pm_bid=$(head -n 1 "$lanyd_pm_file" 2>/dev/null); lanyd_cur_bid=$(cat /proc/sys/kernel/random/boot_id 2>/dev/null); ' +
    '[ -n "$lanyd_pm_bid" ] && [ "$lanyd_pm_bid" = "$lanyd_cur_bid" ] && lanyd_legacy_data_owned && lanyd_data_root_owned=1; fi; fi;'
  const cleanRecoveryCase =
    'CLEAN) [ "$lanyd_data_root_owned" = 1 ] && { lanyd_rfile_ready || { [ "$lanyd_flk" = flock ] && [ "$lanyd_is_local_fs" = 1 ] && [ -n "$lanyd_lboot" ] && [ "${lanyd_pb%:*}" = "${lanyd_lboot%:*}" ] && { [ "$lanyd_pb_st" = pre:flock ] || case "$lanyd_pm_mt" in [0-9]*) [ "$(($(date +%s) - lanyd_pm_mt))" -ge 300 ] ;; *) false ;; esac; }; }; } && lanyd_local_reboot=1 ;;'
  const bootTimeAssignment =
    args.host.os === 'darwin'
      ? 'lanyd_bt=${lanyd_lboot#darwin:};'
      : 'lanyd_bt=$(while read -r lanyd_k lanyd_v _; do [ "$lanyd_k" = "btime" ] && { printf "%s" "$lanyd_v"; break; }; done < /proc/stat 2>/dev/null);'
  const localPathCheckFn =
    args.host.os === 'darwin'
      ? 'lanyd_path_is_local() { [ "$(df -l "$1" 2>/dev/null | wc -l)" -ge 2 ]; };'
      : 'lanyd_path_is_local() { ' +
        'lanyd_mp=$(stat -c %m "$1" 2>/dev/null); ' +
        'case "$lanyd_mp" in /*) ;; *) lanyd_mp=$(df -P "$1" 2>/dev/null | { read -r _; read -r _ _ _ _ _ lanyd_m && printf "%s" "$lanyd_m"; }) ;; esac; ' +
        'case "$lanyd_mp" in *" "* | *"\\\\"*) lanyd_mp_esc=$(printf "%s" "$lanyd_mp" | sed \'s/\\\\/\\\\134/g; s/ /\\\\040/g\') ;; *) lanyd_mp_esc=$lanyd_mp ;; esac; ' +
        'lanyd_fstype=; lanyd_fsrc=; ' +
        'if [ -n "$lanyd_mp_esc" ] && [ -r /proc/self/mountinfo ]; then ' +
        'while read -r _ _ _ _ lanyd_m5 lanyd_mrest; do ' +
        'if [ "$lanyd_m5" = "$lanyd_mp_esc" ]; then lanyd_mafter=${lanyd_mrest#*" - "}; ' +
        'if [ "$lanyd_mafter" != "$lanyd_mrest" ]; then lanyd_fstype=${lanyd_mafter%% *}; lanyd_fsrc=${lanyd_mafter#* }; lanyd_fsrc=${lanyd_fsrc%% *}; fi; fi; ' +
        'done < /proc/self/mountinfo; fi; ' +
        'case "$lanyd_fsrc" in //*) lanyd_fstype= ;; /dev/*) ;; *:*) lanyd_fstype= ;; esac; ' +
        'case "$lanyd_fstype" in ' +
        'ext2 | ext3 | ext4 | xfs | btrfs | zfs | f2fs | jfs | reiserfs | bcachefs | tmpfs | ramfs | overlay | overlayfs | ecryptfs | vfat | exfat | ntfs | ntfs3 | apfs | hfsplus | ufs | nilfs2 | erofs | squashfs) return 0 ;; ' +
        'fuseblk) case "$lanyd_fsrc" in /dev/*) return 0 ;; esac ;; esac; return 1; };'
  const devFlag = args.host.os === 'darwin' ? '-f %d' : '-c %d'
  const fileMtimeExpr = (varName: string): string =>
    args.host.os === 'darwin'
      ? `stat -f %m "$${varName}" 2>/dev/null`
      : `stat -c %Y "$${varName}" 2>/dev/null`
  const flockAcquire =
    args.host.os === 'darwin'
      ? ''
      : 'if lanyd_path_is_local "$lanyd_sd" && command -v flock >/dev/null 2>&1 && { command exec 9>>"$lanyd_llock.flk"; } 2>/dev/null; then while :; do lanyd_fe=$(LC_ALL=C flock -x -n 9 2>&1); lanyd_fr=$?; if [ "$lanyd_fr" -eq 0 ]; then lanyd_flk=flock; break; elif [ "$lanyd_fr" -eq 1 ] && [ -z "$lanyd_fe" ]; then [ "$(date +%s)" -ge "$lanyd_lend" ] && lanyd_guard_abort; lanyd_wstep; else exec 9>&-; break; fi; done; fi; '
  const localRebootCheck =
    `lanyd_pm_mt=$(${fileMtimeExpr('lanyd_need_reboot_check')}); ` +
    'lanyd_is_local_fs=0; lanyd_path_is_local "$lanyd_need_reboot_check" && lanyd_is_local_fs=1; ' +
    'lanyd_same_machine=0; [ -n "$lanyd_lmid" ] && [ "$lanyd_pb_mid" = "$lanyd_lmid" ] && lanyd_same_machine=1; ' +
    'if [ "$lanyd_is_local_fs" = 1 ]; then ' +
    'case "$lanyd_pm_mt:$lanyd_bt" in [0-9]*:[0-9]*) [ "$lanyd_pm_mt" -lt "$lanyd_bt" ] && lanyd_local_reboot=1 ;; esac; fi; ' +
    'if [ "$lanyd_local_reboot" = 0 ]; then ' +
    `${dataRootOwnedCheck} lanyd_ns_probe=$(lanyd_ns_probe_fn); ` +
    `case "$lanyd_ns_probe" in ${args.host.os === 'darwin' ? '' : 'REFUSED) [ "$lanyd_is_local_fs" = 1 ] && [ "$lanyd_data_root_owned" = 1 ] && { [ ! -e "$lanyd_inst_lock" ] || { lanyd_path_is_local "$lanyd_inst_lock" && lanyd_inst_lock_dead; }; } && lanyd_local_reboot=1 ;; '}${cleanRecoveryCase} esac; fi;`
  const inData = (name: string): string => `"$lanyd_ud/${name}"`
  return [
    `lanyd_llock=${args.lockPath}; lanyd_rfile=${args.readinessFile}; lanyd_data_boot=${inData(`.lanyd-launch-boot-${args.slotBootTag}`)}; lanyd_devices_file=${inData(DEVICE_REGISTRY_FILENAME)};`,
    `lanyd_host_inst_file=${inData(HOST_INSTALLATION_FILENAME)}; lanyd_keypair_file=${inData(E2EE_KEYPAIR_FILENAME)}; lanyd_meta_file=${inData(PRIMARY_RUNTIME_METADATA_FILE)}; lanyd_inst_lock=${inData(LANYD_LOCK_FILE_NAME)};`,
    // Define once so WSL direct-exec commands stay well under MAX_COMMAND_LINE_CHARS.
    `lanyd_ns_probe_fn() { ${args.crossNsProbe}; }; lanyd_login_umask=$(umask); umask 077; ` +
      `lanyd_rfile_ready() { [ -s "$lanyd_rfile" ] || return 1; [ "$(head -c ${LANYD_READINESS_MAX_BYTES + 1} "$lanyd_rfile" 2>/dev/null | wc -c)" -le ${LANYD_READINESS_MAX_BYTES} ] || return 2; head -c ${LANYD_READINESS_MAX_BYTES} "$lanyd_rfile" 2>/dev/null | grep -q '"lany_server_ready"'; };`,
    'lanyd_jstr() { sed -n \'s/.*"\'"$1"\'"[[:space:]]*:[[:space:]]*"\\([^"]*\\)".*/\\1/p\' ${2:+"$2"} 2>/dev/null | head -n 1; }; ' +
      'lanyd_legacy_data_owned() { ' +
      'lanyd_rfile_ready || return 1; ' +
      `lanyd_rdev=$(head -c ${LANYD_READINESS_MAX_BYTES} "$lanyd_rfile" 2>/dev/null | lanyd_jstr deviceId); ` +
      '[ -n "$lanyd_rdev" ] && grep -qF "\\"$lanyd_rdev\\"" "$lanyd_devices_file" 2>/dev/null && return 0; ' +
      `lanyd_rcode=$(head -c ${LANYD_READINESS_MAX_BYTES} "$lanyd_rfile" 2>/dev/null | sed -n 's/.*"url"[[:space:]]*:[[:space:]]*"lany:\\/\\/pair?code=\\([^"&]*\\)".*/\\1/p' | head -n 1); ` +
      'if [ -n "$lanyd_rcode" ]; then ' +
      'case $(( ${#lanyd_rcode} % 4 )) in 2) lanyd_rcode="$lanyd_rcode==" ;; 3) lanyd_rcode="$lanyd_rcode=" ;; esac; ' +
      'lanyd_rdec=$(printf "%s" "$lanyd_rcode" | tr "_-" "/+" | { base64 -d 2>/dev/null || base64 -D 2>/dev/null; }); ' +
      'lanyd_inst=$(lanyd_jstr installationId "$lanyd_host_inst_file"); [ -n "$lanyd_inst" ] && case "$lanyd_rdec" in *"\\"$lanyd_inst\\""*) return 0 ;; esac; ' +
      'lanyd_pk=$(lanyd_jstr publicKeyB64 "$lanyd_keypair_file"); [ -n "$lanyd_pk" ] && case "$lanyd_rdec" in *"\\"$lanyd_pk\\""*) return 0 ;; esac; fi; ' +
      '{ [ -n "$lanyd_rdev" ] || [ -n "$lanyd_rcode" ]; } && return 1; ' +
      `if [ -e "$lanyd_meta_file" ]; then lanyd_rrt=$(head -c ${LANYD_READINESS_MAX_BYTES} "$lanyd_rfile" 2>/dev/null | lanyd_jstr runtimeId); [ -n "$lanyd_rrt" ] && grep -qF "\\"$lanyd_rrt\\"" "$lanyd_meta_file" 2>/dev/null; return $?; fi; ` +
      // Cleanly stopped legacy slot with pairing.available:false: boundEndpoint was already probed non-Lany Agent/refused; require same local mount as slot.
      `${args.host.os === 'darwin' ? '' : '[ -n "$lanyd_pm" ] && '}{ [ -z "$lanyd_need_reboot_check" ] || [ "$lanyd_need_reboot_check" = "$lanyd_pm_file" ]; } && head -c ${LANYD_READINESS_MAX_BYTES} "$lanyd_rfile" 2>/dev/null | grep -q '"boundEndpoint"[[:space:]]*:[[:space:]]*"ws://' && lanyd_path_is_local "$lanyd_sd" && lanyd_path_is_local "$lanyd_ud" && lanyd_sdev=$(stat ${devFlag} "$lanyd_sd" 2>/dev/null) && lanyd_udev=$(stat ${devFlag} "$lanyd_ud" 2>/dev/null) && [ -n "$lanyd_sdev" ] && [ "$lanyd_sdev" = "$lanyd_udev" ]; };`,
    // Require kernel reboot or verified same-PID-namespace identity before treating lanyd.lock as dead on Linux.
    ...posixEndedPidNamespaceShellFunction(args.host),
    `lanyd_inst_lock_dead() { ` +
      'lanyd_lk_mid=$(lanyd_jstr machineIdentity "$lanyd_inst_lock"); ' +
      '{ [ -z "$lanyd_lk_mid" ] || { [ -n "$lanyd_lmid" ] && [ "$lanyd_lk_mid" = "$lanyd_lmid" ]; }; } || return 1; ' +
      `lanyd_lkm=$(${fileMtimeExpr('lanyd_inst_lock')}); ` +
      'case "$lanyd_lkm:$lanyd_bt" in [0-9]*:[0-9]*) [ "$lanyd_lkm" -lt "$lanyd_bt" ] && return 0 ;; esac; ' +
      `${
        args.host.os === 'darwin'
          ? 'lanyd_lk_pid=$(sed -n \'s/.*"pid"[[:space:]]*:[[:space:]]*\\([1-9][0-9]*\\).*/\\1/p\' "$lanyd_inst_lock" 2>/dev/null | head -n 1); case "$lanyd_lk_pid" in "" | 0* | *[!0-9]* | ??????????*) return 1 ;; esac; lanyd_pid_state "$lanyd_lk_pid"; [ $? -eq 1 ]; };'
          : 'lanyd_lk_bid=$(lanyd_jstr bootId "$lanyd_inst_lock"); lanyd_cur_bid=$(cat /proc/sys/kernel/random/boot_id 2>/dev/null); [ -n "$lanyd_lk_bid" ] && [ -n "$lanyd_cur_bid" ] && [ "$lanyd_lk_bid" != "$lanyd_cur_bid" ] && return 0; ' +
            'lanyd_lk_pns=$(lanyd_jstr linuxPidNs "$lanyd_inst_lock"); if [ -n "$lanyd_lk_pns" ]; then [ -n "$lanyd_pns" ] || return 1; if [ "$lanyd_lk_pns" != "$lanyd_pns" ]; then [ -n "$lanyd_lk_bid" ] && [ "$lanyd_lk_bid" = "$lanyd_cur_bid" ] && [ -n "$lanyd_lk_mid" ] && [ -n "$lanyd_lmid" ] && lanyd_pns_ended "$lanyd_lk_pns"; return $?; fi; else lanyd_lk_host=$(lanyd_jstr host "$lanyd_inst_lock"); { [ -z "$lanyd_lk_host" ] || [ "$lanyd_lk_host" = "$lanyd_lnode" ]; } || return 1; case "$lanyd_lkm" in [0-9]*) [ "$(($(date +%s) - lanyd_lkm))" -ge 300 ] || return 1 ;; *) return 1 ;; esac; fi; ' +
            'lanyd_lk_pid=$(sed -n \'s/.*"pid"[[:space:]]*:[[:space:]]*\\([1-9][0-9]*\\).*/\\1/p\' "$lanyd_inst_lock" 2>/dev/null | head -n 1); case "$lanyd_lk_pid" in "" | 0* | *[!0-9]* | ??????????*) return 1 ;; esac; ' +
            'lanyd_lk_st=$(lanyd_jstr linuxStartTicks "$lanyd_inst_lock"); case "$lanyd_lk_st" in *[!0-9]*) lanyd_lk_st= ;; esac; lanyd_pid_state "$lanyd_lk_pid"; lanyd_lks=$?; [ "$lanyd_lks" -eq 1 ] && return 0; [ "$lanyd_lks" -eq 0 ] && [ -n "$lanyd_lk_st" ] && { lanyd_lk_cs=$(lanyd_pstart "$lanyd_lk_pid" 2>/dev/null); [ -n "$lanyd_lk_cs" ] && [ "$lanyd_lk_cs" != "$lanyd_lk_st" ]; }; };'
      }`,
    posixProcessAliveShellFunction(),
    // 0 live same-UID, 1 proven absent/zombie, 2 EPERM/unverifiable (foreign UID).
    `lanyd_pid_state() { lanyd_pe=$(LC_ALL=C kill -0 "$1" 2>&1) || { case "$lanyd_pe" in ${POSIX_NO_SUCH_PROCESS_CASE}) return 1;; *) return 2;; esac; }; ` +
      'lanyd_st=$(ps -o stat= -p "$1" 2>/dev/null) && [ -n "$lanyd_st" ] || lanyd_st=$(cat "/proc/$1/stat" 2>/dev/null) && lanyd_st=${lanyd_st##*") "}; ' +
      'case "$lanyd_st" in Z*) return 1;; esac; return 0; };',
    posixProcessArgsShellFunction(),
    `lanyd_launcher=${args.launcher}; lanyd_server=${args.server}; lanyd_standalone=${args.standalone};${args.legacyNodePath !== undefined ? ` lanyd_legacy_rt=${quotePosixShell(args.legacyNodePath)};` : ''}`,
    posixSlotServerArgsMatchShellFunction(),
    'lanyd_matches_slot() { { [ "$1" = "$$" ] || [ "$1" = "$PPID" ]; } && return 1; ' +
      'lanyd_ma=$(lanyd_args "$1") || return 1; lanyd_matches_args "$lanyd_ma"; };',
    posixSlotLivePidShellFunction(),
    // Single universal POSIX mutex (mkdir + host/boot/PID-scoped owner file + start-time identity + rmdir; no unmatched globs for zsh NOMATCH).
    'lanyd_lock_claim() { lanyd_oc=$(ls -1 "$1" 2>/dev/null | grep -c "^owner\\."); [ "${lanyd_oc:-0}" -eq 1 ] && [ -e "$1/$lanyd_ofile" ]; }; ' +
      'lanyd_pstart() { if lanyd_ps=$(cat "/proc/$1/stat" 2>/dev/null); then printf "%s\\n" "${lanyd_ps##*") "}" | { read -r _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ lanyd_p20 _ && printf "%s" "$lanyd_p20"; }; else TZ=UTC LC_ALL=C ps -o lstart= -p "$1" 2>/dev/null; fi; }; ' +
      `lanyd_guard_abort() { printf "%s\\n" ${LANYD_LAUNCH_BLOCKED_MARKER}; exit 1; }; lanyd_fin_boot() { [ -n "$lanyd_lboot" ] && [ "$lanyd_flk" = flock ] || return 0; lanyd_pbt="$lanyd_pid-boot.tmp.$$"; printf "%s\\n%s\\n" "$lanyd_lboot" "$lanyd_lmid" > "$lanyd_pbt" 2>/dev/null && command mv -f "$lanyd_pbt" "$lanyd_pid-boot" 2>/dev/null || { rm -f "$lanyd_pbt" 2>/dev/null; return 1; }; }; ` +
      'lanyd_wstep() { sleep 0.05 2>/dev/null || sleep 1; }; ' +
      `${posixLaunchBootIdentityAssignment(args.host)} ${bootTimeAssignment} ${machineIdAssignment} ${localPathCheckFn} ` +
      'lanyd_lnode=$(uname -n 2>/dev/null || :); lanyd_lid=${lanyd_lmid:-$lanyd_lnode}; lanyd_self_start=$(lanyd_pstart "$$" 2>/dev/null || :); ' +
      'lanyd_otag=$(printf "%s" "${lanyd_lid:-local}_${lanyd_lboot:-noboot}" | tr -c "A-Za-z0-9_-" "_"); lanyd_ofile="owner.${lanyd_otag}.$$"; ' +
      'lanyd_ldir="$lanyd_llock.d"; lanyd_ltmp="$lanyd_llock.tmp.${lanyd_otag}.$$"; lanyd_ticket=; lanyd_spid=; lanyd_dbt=; lanyd_pbt=; lanyd_dbb=; lanyd_lheld=0; lanyd_flk=; ' +
      'trap \'rm -f "$lanyd_ltmp" ${lanyd_dbt:+"$lanyd_dbt"} ${lanyd_pbt:+"$lanyd_pbt"} ${lanyd_dbb:+"$lanyd_dbb"} ${lanyd_ticket:+"$lanyd_ticket"} ${lanyd_spid:+"$lanyd_spid" "$lanyd_spid.tmp"} 2>/dev/null; if [ "$lanyd_lheld" = 1 ]; then rm -f "$lanyd_ldir/$lanyd_ofile" 2>/dev/null; rmdir "$lanyd_ldir" 2>/dev/null; fi; exec 9>&- 2>/dev/null\' EXIT; ' +
      "trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM; " +
      `lanyd_lend=$(($(date +%s) + 11)); ${flockAcquire}` +
      'lanyd_lempty=0; while :; do ' +
      'if mkdir "$lanyd_ldir" 2>/dev/null; then ' +
      'if printf "%s\\n%s\\n%s\\n%s\\n" "$lanyd_lboot" "$lanyd_self_start" "$lanyd_lid" "$lanyd_flk" > "$lanyd_ltmp" 2>/dev/null && { ln "$lanyd_ltmp" "$lanyd_ldir/$lanyd_ofile" 2>/dev/null || { [ ! -e "$lanyd_ldir/$lanyd_ofile" ] && command mv "$lanyd_ltmp" "$lanyd_ldir/$lanyd_ofile" 2>/dev/null; }; }; then ' +
      'rm -f "$lanyd_ltmp" 2>/dev/null; ' +
      'if lanyd_lock_claim "$lanyd_ldir"; then lanyd_lheld=1; break; fi; ' +
      'rm -f "$lanyd_ldir/$lanyd_ofile" 2>/dev/null; rmdir "$lanyd_ldir" 2>/dev/null; ' +
      'else rm -f "$lanyd_ltmp" 2>/dev/null; rmdir "$lanyd_ldir" 2>/dev/null; fi; ' +
      'else lanyd_seen=0; lanyd_owners=$(ls -1 "$lanyd_ldir" 2>/dev/null | grep "^owner\\."); ' +
      'if [ -n "$lanyd_owners" ]; then lanyd_seen=1; lanyd_lempty=0; ' +
      'printf "%s\\n" "$lanyd_owners" | while IFS= read -r lanyd_on; do lanyd_of="$lanyd_ldir/$lanyd_on"; [ -e "$lanyd_of" ] || continue; ' +
      'lanyd_lp=${lanyd_on##*.}; ' +
      'lanyd_oh=$(head -n 1 "$lanyd_of" 2>/dev/null); lanyd_os=$(sed -n "2p" "$lanyd_of" 2>/dev/null); lanyd_omid=$(sed -n "3p" "$lanyd_of" 2>/dev/null); lanyd_oflk=$(sed -n "4p" "$lanyd_of" 2>/dev/null); ' +
      'case "$lanyd_lp" in "" | 0* | *[!0-9]* | ??????????* ) ;; * ) ' +
      'lanyd_reclaim=0; ' +
      'if { [ -n "$lanyd_lboot" ] && [ "$lanyd_oh" = "$lanyd_lboot" ] && { { [ -n "$lanyd_lid" ] && [ "$lanyd_omid" = "$lanyd_lid" ]; } || { [ -z "$lanyd_lmid" ] && lanyd_path_is_local "$lanyd_of"; }; }; } || { [ -z "$lanyd_lboot" ] && [ -z "$lanyd_oh" ] && lanyd_path_is_local "$lanyd_of"; }; then ' +
      'lanyd_pid_state "$lanyd_lp"; lanyd_lps=$?; ' +
      'if [ "$lanyd_lps" -eq 1 ]; then lanyd_reclaim=1; ' +
      'elif [ "$lanyd_lps" -eq 0 ] && [ -n "$lanyd_os" ]; then lanyd_cs=$(lanyd_pstart "$lanyd_lp" 2>/dev/null); [ -n "$lanyd_cs" ] && [ "$lanyd_cs" != "$lanyd_os" ] && lanyd_reclaim=1; fi; ' +
      // Kernel flock spans Linux PID namespaces: holding FD 9 proves a same-kernel local flock owner exited; otherwise require reboot.
      `else if [ "$lanyd_flk" = flock ] && [ "$lanyd_oflk" = flock ] && [ -n "$lanyd_lboot" ] && [ "\${lanyd_oh%:*}" = "\${lanyd_lboot%:*}" ] && lanyd_path_is_local "$lanyd_of"; then lanyd_reclaim=1; ` +
      `else lanyd_om=$(${fileMtimeExpr('lanyd_of')}); ` +
      'case "$lanyd_om:$lanyd_bt" in [0-9]*:[0-9]*) [ "$lanyd_om" -lt "$lanyd_bt" ] && lanyd_path_is_local "$lanyd_of" && lanyd_reclaim=1 ;; esac; fi; fi; ' +
      'if [ "$lanyd_reclaim" = 1 ]; then rm -f "$lanyd_of" 2>/dev/null; rmdir "$lanyd_ldir" 2>/dev/null; fi;; esac; done; fi; ' +
      'if [ "$lanyd_seen" = 0 ] && [ -d "$lanyd_ldir" ]; then ' +
      'lanyd_lempty=$((lanyd_lempty + 1)); [ "$lanyd_lempty" -ge 5 ] && { rmdir "$lanyd_ldir" 2>/dev/null; lanyd_lempty=0; }; fi; fi; ' +
      '[ "$(date +%s)" -ge "$lanyd_lend" ] && lanyd_guard_abort; ' +
      'lanyd_wstep; done;',
    // Never replace markers from another host or isolated PID namespace; verify boot+PID-ns identity independently of hostname.
    `lanyd_pm_file="$lanyd_pid${LANYD_PID_MACHINE_FILENAME.slice(LANYD_PID_FILENAME.length)}";`,
    'lanyd_pm_boot_file="$lanyd_pid-boot";',
    'lanyd_pb=$(head -n 1 "$lanyd_pm_boot_file" 2>/dev/null); lanyd_pb_mid=$(sed -n "2p" "$lanyd_pm_boot_file" 2>/dev/null); lanyd_pb_st=$(sed -n "3p" "$lanyd_pm_boot_file" 2>/dev/null); lanyd_pm=$(cat "$lanyd_pm_file" 2>/dev/null); ' +
      'lanyd_need_reboot_check=; ' +
      'if [ -n "$lanyd_pb" ]; then ' +
      'lanyd_same_boot=0; ' +
      'if [ -n "$lanyd_lboot" ] && { [ "$lanyd_pb" = "$lanyd_lboot" ] || { [ -n "$lanyd_pns" ] && case "$lanyd_pb" in */*) [ "${lanyd_pb%:*}" = "${lanyd_lboot%:*}" ] && [ "${lanyd_pb##*/}" = "$lanyd_pns" ] ;; *) false ;; esac; }; }; then lanyd_same_boot=1; fi; ' +
      'if [ "$lanyd_same_boot" != 1 ] || { [ -n "$lanyd_pb_mid" ] && [ -n "$lanyd_lmid" ] && [ "$lanyd_pb_mid" != "$lanyd_lmid" ]; }; then lanyd_need_reboot_check=$lanyd_pm_boot_file; fi; ' +
      `elif [ -n "$lanyd_pm" ]; then lanyd_here=$(${LANYD_LAUNCH_MACHINE_COMMAND} 2>/dev/null); ` +
      '[ "$lanyd_pm" != "$lanyd_here" ] && lanyd_need_reboot_check=$lanyd_pm_file; fi; ' +
      'if [ -n "$lanyd_need_reboot_check" ]; then ' +
      `lanyd_local_reboot=0; ${localRebootCheck} ` +
      '[ "$lanyd_local_reboot" = 1 ] || lanyd_guard_abort; fi;',
    `lanyd_cur_pid=$(cat ${args.pidFile} 2>/dev/null);`,
    'case "$lanyd_cur_pid" in "" | 0* | *[!0-9]* | ??????????* ) ;; ' +
      '* ) if [ "$lanyd_cur_pid" != "$$" ] && [ "$lanyd_cur_pid" != "$PPID" ]; then ' +
      'lanyd_pid_state "$lanyd_cur_pid"; lanyd_cps=$?; ' +
      'if [ "$lanyd_cps" -eq 0 ]; then ' +
      'if lanyd_cur_ma=$(lanyd_args "$lanyd_cur_pid"); then ' +
      `if lanyd_matches_args "$lanyd_cur_ma"; then printf "%s\\n%s\\n" ${LANYD_LAUNCH_REUSED_MARKER} "$lanyd_cur_pid"; exit 0; fi; ` +
      'elif lanyd_alive "$lanyd_cur_pid"; then lanyd_guard_abort; fi; ' +
      'elif [ "$lanyd_cps" -eq 2 ]; then ' +
      'if ! lanyd_cur_ma=$(lanyd_args "$lanyd_cur_pid") || lanyd_matches_args "$lanyd_cur_ma"; then lanyd_guard_abort; fi; fi; fi;; esac;',
    'lanyd_slot_live_pid; lanyd_scan_st=$?;',
    // Defer .lanyd-pid repair until the caller validates runtime metadata ownership so stale readiness is never promoted to LIVE.
    `if [ "$lanyd_scan_st" -eq 0 ] && [ -n "$lanyd_live_pid" ]; then printf "%s\\n%s\\n" ${LANYD_LAUNCH_REUSED_MARKER} "$lanyd_live_pid"; exit 0; fi;`,
    'if [ "$lanyd_scan_st" -eq 2 ]; then lanyd_guard_abort; fi;',
    // Unmarked slots, legacy .lanyd-pid-machine, or Linux hosts without PID-ns ID lack namespace identity; probe the data root before replacing markers.
    'if { [ -z "$lanyd_pb" ] || { [ -r /proc/self/cmdline ] && [ -z "$lanyd_pns" ]; }; } && [ -z "$lanyd_need_reboot_check" ]; then ' +
      'lanyd_leg_probe=$(lanyd_ns_probe_fn); ' +
      'case "$lanyd_leg_probe" in CLEAN | REFUSED | MISSING_SOCK) ' +
      'lanyd_rfile_ready; case $? in 0) lanyd_legacy_data_owned || lanyd_guard_abort ;; 2) lanyd_guard_abort ;; esac; ' +
      'if [ "$lanyd_leg_probe" = REFUSED ]; then { lanyd_path_is_local "$lanyd_meta_file" && { [ ! -e "$lanyd_inst_lock" ] || { lanyd_path_is_local "$lanyd_inst_lock" && lanyd_inst_lock_dead; }; }; } || lanyd_guard_abort; fi; ' +
      'if [ "$lanyd_leg_probe" = MISSING_SOCK ]; then { [ -e "$lanyd_inst_lock" ] && lanyd_path_is_local "$lanyd_inst_lock" && lanyd_inst_lock_dead; } || lanyd_guard_abort; fi ;; ' +
      'BAD_META) lanyd_rfile_ready; case $? in 0) lanyd_legacy_data_owned || lanyd_guard_abort ;; 2) lanyd_guard_abort ;; esac; lanyd_leg_ok=0; ' +
      `if [ -e "$lanyd_inst_lock" ]; then if lanyd_path_is_local "$lanyd_inst_lock"; then lanyd_lkm=$(${fileMtimeExpr('lanyd_inst_lock')}); case "$lanyd_lkm" in [0-9]*) [ "$(($(date +%s) - lanyd_lkm))" -gt 30 ] && lanyd_inst_lock_dead && lanyd_leg_ok=1 ;; esac; fi; ` +
      `elif [ -e "$lanyd_meta_file" ] && lanyd_path_is_local "$lanyd_meta_file"; then lanyd_mm=$(${fileMtimeExpr('lanyd_meta_file')}); case "$lanyd_mm:$lanyd_bt" in [0-9]*:[0-9]*) [ "$lanyd_mm" -lt "$lanyd_bt" ] && lanyd_leg_ok=1 ;; esac; fi; [ "$lanyd_leg_ok" = 1 ] || lanyd_guard_abort ;; ` +
      '*) lanyd_guard_abort ;; esac; fi;'
  ]
}

/** Hold the launch lock until the launched PID has exec'd into the server (or exited); only abort proven hung wrappers. */
export function posixWaitForSlotExecCommand(pidExpr: string): string {
  return (
    'lanyd_eend=$(($(date +%s) + 10)); ' +
    `while [ "$(date +%s)" -lt "$lanyd_eend" ] && lanyd_alive ${pidExpr} && ! lanyd_matches_slot ${pidExpr}; do lanyd_wstep; done; ` +
    `if lanyd_matches_slot ${pidExpr}; then :; ` +
    `elif ! lanyd_alive ${pidExpr}; then [ ! -e "$lanyd_inst_lock" ] && [ ! -e "$lanyd_meta_file" ] && [ ! -s "$lanyd_rfile" ] && rm -f "$lanyd_pid-boot" "$lanyd_data_boot" 2>/dev/null || :; ` +
    `else lanyd_ea=$(lanyd_args ${pidExpr} 2>/dev/null); ` +
    'while :; do case "$lanyd_ea" in " "* | "\t"*) lanyd_ea=${lanyd_ea#?} ;; *) break ;; esac; done; ' +
    'case "$lanyd_ea" in sh\\ * | */sh\\ * | bash\\ * | */bash\\ * | dash\\ * | */dash\\ * | zsh\\ * | */zsh\\ * | ash\\ * | */ash\\ * | ksh\\ * | */ksh\\ *) ' +
    `case "$lanyd_ea" in *"lanyd_matches_slot()"* | *"lanyd-launch"*) kill ${pidExpr} 2>/dev/null || :; rm -f "$lanyd_pid" 2>/dev/null || :;; esac;; esac; ` +
    'exit 1; fi;'
  )
}
