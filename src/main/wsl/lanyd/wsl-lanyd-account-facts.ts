/** The Linux account a WSL host runs as, its lanyd key, and any other account's lanyd in the distro (#49180). */
import { LanydHostUnsupportedError } from '../../lanyd/diagnostics/lanyd-host-unavailable'
import { execCommand } from '../../ssh/remote-exec/remote-exec-command'
import { createWslLanydHostTransport } from './wsl-lanyd-host-transport'
import { pinnedWslHostLinuxUser } from './wsl-lanyd-host-user'
import { lanydPublicKeyCommand } from '../host-lifecycle/wsl-host-ssh-lanyd-conflict'
import type { WslLanydHostTarget } from './wsl-lanyd-host-target'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'

const USER_MARKER = '__LANY_WSL_USER__ '
const KEY_MARKER = '__LANY_WSL_KEY__ '
const PEER_MARKER = '__LANY_WSL_PEER__ '
// Every managed lanyd's argv names its entry this way; the probe's own argv runs as this account.
const LANYD_ARGV = '/lanyd.js --json --bind '

/** Test seams: where the probe reads the process list, and the /proc it falls back to. */
type FactsSources = { processes: string; procRoot: string }

/**
 * `uid args` per process. Minimal distros ship no ps (#65477): there, read each process's
 * effective uid from /proc/<pid>/status and its argv from /proc/<pid>/cmdline.
 */
function procProcessesFunction(procRoot: string): string {
  return (
    `_lany_proc_processes() { for _lany_p in ${quotePosixShell(procRoot)}/[0-9]*; do _lany_u=; ` +
    'while read -r _lany_k _lany_r _lany_e _lany_rest; do ' +
    'if [ "$_lany_k" = Uid: ]; then _lany_u=$_lany_e; break; fi; ' +
    'done 2>/dev/null < "$_lany_p/status"; [ -n "$_lany_u" ] || continue; ' +
    'printf \'%s %s\\n\' "$_lany_u" "$(tr \'\\000\' \' \' 2>/dev/null < "$_lany_p/cmdline")"; done; };'
  )
}

const PROCESSES = '{ ps -eo uid=,args= 2>/dev/null || _lany_proc_processes; }'

/** Account and key lines, then the first other account running a managed lanyd here, if any. */
export function wslAccountFactsCommand(sources: Partial<FactsSources> = {}): string {
  return [
    procProcessesFunction(sources.procRoot ?? '/proc'),
    `_lany_me=$(id -u); printf '${USER_MARKER}%s %s\\n' "$_lany_me" "$(id -un 2>/dev/null)";`,
    `printf '${KEY_MARKER}%s\\n' "$(${lanydPublicKeyCommand('$HOME')})";`,
    // Builtins only: minimal distros ship no awk (#65477).
    `_lany_peer=$(${sources.processes ?? PROCESSES} | while read -r _lany_uid _lany_args; do`,
    `[ "$_lany_uid" != "$_lany_me" ] || continue;`,
    `case "$_lany_uid $_lany_args" in (*${quotePosixShell(LANYD_ARGV)}*) printf %s "$_lany_uid"; break;; esac; done);`,
    `printf '${PEER_MARKER}%s %s\\n' "$_lany_peer" "$([ -n "$_lany_peer" ] && getent passwd "$_lany_peer" | cut -d: -f1)"`
  ].join(' ')
}

export const WSL_ACCOUNT_FACTS_COMMAND = wslAccountFactsCommand()

/** `name` is null when the account has no passwd entry, so nothing may pin it. */
export type WslLinuxAccount = { uid: string; name: string | null }

export type WslAccountFacts = {
  account?: WslLinuxAccount
  /** This account's lanyd host key, or null when it has none yet. */
  ownKey?: string | null
  /** Another account whose managed lanyd also runs in this distro (on its own port). */
  otherServerAccount?: WslLinuxAccount
}

function readAccount(line: string, marker: string): WslLinuxAccount | null | undefined {
  if (!line.startsWith(marker)) {
    return undefined
  }
  const [uid = '', name = ''] = line.slice(marker.length).trim().split(/\s+/)
  return /^\d+$/.test(uid) ? { uid, name: name || null } : null
}

/** Null when the lines aren't the command's two lines; otherwise whatever they proved. */
export function readWslAccountFacts(
  userLine: string,
  keyLine: string,
  peerLine: string
): WslAccountFacts | null {
  const account = readAccount(userLine, USER_MARKER)
  const peer = readAccount(peerLine, PEER_MARKER)
  if (account === undefined || peer === undefined || !keyLine.startsWith(KEY_MARKER)) {
    return null
  }
  const ownKey = keyLine.slice(KEY_MARKER.length).trim() || null
  return {
    ...(account ? { account, ownKey } : {}),
    ...(peer && peer.uid !== account?.uid ? { otherServerAccount: peer } : {})
  }
}

const warnedPeers = new Set<string>()

/** Each account's lanyd binds its own port, so they coexist; say once that two run here. */
export function noteWslOtherAccountServer(distro: string, other: WslLinuxAccount): void {
  const key = `${distro}\0${other.uid}`
  if (!warnedPeers.has(key)) {
    warnedPeers.add(key)
    console.warn(
      `[wsl-hosts] ${distro} also runs Lany Agent’s server for the Linux user ${accountName(other)}; this host keeps its own account’s server and port.`
    )
  }
}

/** The distro's default account when the host is pinned to another; null when it's the same or unread. */
export async function readWslDefaultUserBesidePin(
  target: WslLanydHostTarget,
  signal: AbortSignal
): Promise<string | null> {
  const pinned = pinnedWslHostLinuxUser(target.distro)
  if (!pinned) {
    return null
  }
  // Its own wsl.exe, unpinned: only the default user's shell can say who that is.
  const transport = createWslLanydHostTransport({ target, user: null, commandLoops: false, signal })
  try {
    const name = (await execCommand(transport, 'id -un', { signal })).trim()
    return name && name !== pinned ? name : null
  } catch {
    return null
  } finally {
    transport.dispose()
  }
}

function accountName(account: WslLinuxAccount): string {
  return account.name ?? `uid ${account.uid}`
}

/** Final until the user's Connect: an unpinned host's default account isn't the paired server's. */
export class WslHostAccountChangedError extends LanydHostUnsupportedError {
  readonly code = 'wsl_host_account_changed'
  constructor(
    readonly distro: string,
    readonly account: WslLinuxAccount
  ) {
    // Neutral: a reset identity looks the same; only Connect's search can tell the user changed.
    super(
      `The Lany Agent server for ${distro}’s default Linux user (${accountName(account)}) isn’t the one ` +
        'this desktop paired with. Click Connect to look for it under the distro’s other Linux ' +
        'users, or remove the WSL host and add it again to use this one.'
    )
    this.name = 'WslHostAccountChangedError'
  }
}

/** Final: no Linux user in the distro holds the paired server, so only a fresh Add helps. */
export class WslHostPairedAccountMissingError extends LanydHostUnsupportedError {
  readonly code = 'wsl_host_paired_account_missing'
  constructor(distro: string) {
    super(
      `No Linux user in ${distro} runs the Lany Agent server this desktop paired with (it was ` +
        'reinstalled, its identity was reset, or Lany Agent couldn’t look as root). Remove the WSL host ' +
        'and add it again.'
    )
    this.name = 'WslHostPairedAccountMissingError'
  }
}
