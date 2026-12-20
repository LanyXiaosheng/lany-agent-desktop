/** Whether any process runs from an lanyd slot: its server, or a terminal daemon a candidate spawned there, which outlives the candidate's stop. */
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { posixProcessArgsShellFunction } from '../../managed-server/install/lanyd-remote-host-support'
import { isLanydInstallDirLive } from '../../managed-server/install/lanyd-remote-gc'
import {
  execCommand,
  isUnconfirmedSshCommandTermination
} from '../../ssh/remote-exec/remote-exec-command'
import { joinRemotePath, type RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import type { LanydSlotOptions } from '../../managed-server/activation/lanyd-recovery-slot'

// Every shell running this probe carries it in argv, so the probe never counts itself.
const PROBE_MARKER = '__LANY_SLOT_PROCESS_PROBE__'

/** Prints LIVE, DEAD or UNKNOWN; anything unreadable is UNKNOWN. */
export function wslLanydSlotProcessProbeCommand(
  host: RemoteHostPlatform,
  slotDir: string,
  userDataDir: string
): string {
  const slot = quotePosixShell(`${slotDir.replace(/\/+$/u, '')}/`)
  const daemonDir = quotePosixShell(joinRemotePath(host, userDataDir, 'daemon'))
  const inSlot =
    'grep -F -e "$lanyd_slot" -e "$lanyd_real/" | ' + `grep -vF -- ${PROBE_MARKER} | grep -q .`
  return [
    `lanyd_slot=${slot}; lanyd_ddir=${daemonDir}; : ${PROBE_MARKER};`,
    // Node realpaths its entry, so a daemon behind a symlinked home names the resolved slot.
    'lanyd_real=$(cd "$lanyd_slot" 2>/dev/null && pwd -P) && [ -n "$lanyd_real" ] || { echo UNKNOWN; exit 0; };',
    posixProcessArgsShellFunction(),
    // A live daemon whose pid file names it must be identified, not skipped.
    'for lanyd_df in "$lanyd_ddir"/daemon-v*.pid; do [ -f "$lanyd_df" ] || continue;',
    'lanyd_dp=$(sed -n \'s/.*"pid":\\([0-9][0-9]*\\).*/\\1/p\' "$lanyd_df" | head -n 1);',
    '[ -n "$lanyd_dp" ] || continue; kill -0 "$lanyd_dp" 2>/dev/null || continue;',
    'lanyd_da=$(lanyd_args "$lanyd_dp") || { echo UNKNOWN; exit 0; };',
    `printf '%s\\n' "$lanyd_da" | ${inSlot} && { echo LIVE; exit 0; };`,
    'done;',
    // Capture first so the filters below never list themselves.
    'if lanyd_all=$(ps -ww -eo args= 2>/dev/null) && [ -n "$lanyd_all" ]; then :;',
    'elif [ -r /proc/self/cmdline ]; then',
    'lanyd_all=$(for lanyd_p in /proc/[0-9]*; do tr "\\000" " " < "$lanyd_p/cmdline" 2>/dev/null; echo; done);',
    'else echo UNKNOWN; exit 0; fi;',
    `if printf '%s\\n' "$lanyd_all" | ${inSlot}; then echo LIVE; else echo DEAD; fi`
  ].join(' ')
}

/** True unless both the server's pid file and a process scan prove nothing runs from the slot. */
export async function isWslLanydSlotInUse(
  slot: LanydSlotOptions,
  slotDir: string
): Promise<boolean> {
  if (await isLanydInstallDirLive(slot, slotDir)) {
    return true
  }
  try {
    const answer = await execCommand(
      slot.conn,
      wslLanydSlotProcessProbeCommand(slot.host, slotDir, slot.userDataDir),
      { wrapCommand: true, signal: slot.signal }
    )
    return answer.trim().split('\n').at(-1)?.trim() !== 'DEAD'
  } catch (error) {
    if (isUnconfirmedSshCommandTermination(error)) {
      throw error
    }
    return true
  }
}
