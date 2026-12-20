// Preferred ports may belong to other runtimes; tunnel to the active slot's published bound port.
import {
  getRuntimeSshAccess,
  type KnownRuntimeEnvironment
} from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import { PRIMARY_RUNTIME_METADATA_FILE } from '../../../shared/remote-runtime/bootstrap/runtime-bootstrap'
import {
  LANYD_LAUNCHER_FILENAME,
  LANYD_SERVER_ENTRY_FILENAME
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { LANYD_STANDALONE_POSIX_EXECUTABLE } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-executable'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import { LANYD_LOCK_FILE_NAME } from '../../lanyd/instance-lock/lanyd-instance-lock'
import { isWindowsRemoteHost, joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'
import type { ServeReadiness } from '../../server/serve-readiness'
import { managedLanydInstallDir } from './lanyd-managed-runtime-context'
import { resolveLanydRemoteContext, type LanydRemoteContext } from '../install/lanyd-remote-context'
import {
  posixProcessAliveShellFunction,
  posixProcessArgsShellFunction
} from '../install/lanyd-remote-host-support'
import { posixSlotServerArgsMatchShellFunction } from '../install/lanyd-remote-pid-marker'
import { selectLanydSlotRuntimeCommand } from '../install/lanyd-remote-runtime'
import {
  parseLanydReadinessWaitOutput,
  readLanydReadinessNowCommand
} from '../install/lanyd-remote-readiness-wait'
import {
  execLanydRemote,
  type LanydRemoteExecTarget
} from '../install/lanyd-remote-runtime-control'
import { refreshManagedLanydSshAuthSock } from '../install/lanyd-ssh-auth-sock'
import {
  LANYD_RUNTIME_METADATA_MAX_BYTES,
  parseEndpointPort,
  parseLanydRuntimeMetadataEndpoint,
  posixMetadataIncarnationCheckShell
} from '../install/lanyd-runtime-metadata-parse'
import type { LanydHostTarget, LanydHostTransport } from '../install/lanyd-host-transport'
import { parsePairingCode } from '../../../shared/remote-runtime/pairing/pairing'

export { parseEndpointPort, parseLanydRuntimeMetadataEndpoint }

export type LanydTunnelPortInput = {
  environment: KnownRuntimeEnvironment
  target: SshTarget
  connection: LanydHostTransport
}

export function lanydBoundPort(readiness: Pick<ServeReadiness, 'boundEndpoint'>): number | null {
  return parseEndpointPort(readiness.boundEndpoint)
}

async function readLiveRuntimeMetadataPort(
  context: LanydRemoteContext,
  remoteInstallDir: string
): Promise<number | null> {
  if (isWindowsRemoteHost(context.host)) {
    return null
  }
  const metadataPath = quotePosixShell(
    joinRemotePath(context.host, context.userDataDir, PRIMARY_RUNTIME_METADATA_FILE)
  )
  const launcher = quotePosixShell(
    joinRemotePath(context.host, remoteInstallDir, LANYD_LAUNCHER_FILENAME)
  )
  const server = quotePosixShell(
    joinRemotePath(context.host, remoteInstallDir, LANYD_SERVER_ENTRY_FILENAME)
  )
  const standalone = quotePosixShell(
    joinRemotePath(context.host, remoteInstallDir, LANYD_STANDALONE_POSIX_EXECUTABLE)
  )
  const lockPath = quotePosixShell(
    joinRemotePath(context.host, context.userDataDir, LANYD_LOCK_FILE_NAME)
  )
  const statStampExpr =
    context.host.os === 'darwin'
      ? `stat -f "%m:%i" ${metadataPath} 2>/dev/null`
      : `stat -c "%Y:%i" ${metadataPath} 2>/dev/null`
  const incarnationCheck = posixMetadataIncarnationCheckShell(
    context.host,
    '"$lanyd_mpid"',
    lockPath
  )
  // Read, validate incarnation, and emit the exact same metadata snapshot in one command so a concurrent rewrite cannot split port and PID checks.
  const probe = [
    `[ -r ${metadataPath} ] || exit 0;`,
    `lanyd_st1=$(${statStampExpr}); [ -n "$lanyd_st1" ] || exit 0;`,
    `lanyd_raw=$(head -c ${LANYD_RUNTIME_METADATA_MAX_BYTES + 1} ${metadataPath} 2>/dev/null) || exit 0;`,
    `lanyd_st2=$(${statStampExpr}); [ "$lanyd_st1" = "$lanyd_st2" ] || exit 0;`,
    'lanyd_mm=${lanyd_st1%%:*};',
    'lanyd_mpid=$(printf "%s\\n" "$lanyd_raw" | sed -n \'s/.*"pid"[[:space:]]*:[[:space:]]*\\([1-9][0-9]*\\).*/\\1/p\' | head -n 1);',
    'case "$lanyd_mpid" in "" | 0* | *[!0-9]* | ??????????*) exit 0 ;; esac;',
    posixProcessAliveShellFunction(),
    posixProcessArgsShellFunction(),
    `lanyd_runtime=$( { ${selectLanydSlotRuntimeCommand(context.host, remoteInstallDir, '')}; } >/dev/null 2>&1 && printf "%s" "$lanyd_runtime" ) || lanyd_runtime=;`,
    `lanyd_launcher=${launcher}; lanyd_server=${server}; lanyd_standalone=${standalone};`,
    posixSlotServerArgsMatchShellFunction(),
    'lanyd_alive "$lanyd_mpid" || exit 0;',
    'lanyd_ma=$(lanyd_args "$lanyd_mpid") && lanyd_matches_args "$lanyd_ma" || exit 0;',
    incarnationCheck,
    'printf "%s\\n%s\\n" "$lanyd_mpid" "$lanyd_raw"'
  ].join(' ')
  const output = await execLanydRemote({ conn: context.connection, host: context.host }, probe)
  const newline = output.indexOf('\n')
  if (newline === -1) {
    return null
  }
  const validatedPid = Number(output.slice(0, newline).trim())
  const candidate = parseLanydRuntimeMetadataEndpoint(output.slice(newline + 1))
  return candidate && candidate.pid === validatedPid ? candidate.port : null
}

async function readManagedLanydSlotReadiness(
  target: LanydRemoteExecTarget & { remoteInstallDir: string }
): Promise<ServeReadiness | null> {
  const parsed = parseLanydReadinessWaitOutput(
    target.host,
    await execLanydRemote(
      target,
      readLanydReadinessNowCommand(target.host, target.remoteInstallDir)
    )
  )
  return parsed.state === 'ready' ? parsed.readiness : null
}

export async function readActiveManagedLanydReadiness(input: {
  target: LanydHostTarget
  connection: LanydHostTransport
}): Promise<ServeReadiness | null> {
  const context = await resolveLanydRemoteContext(input.target, input.connection)
  const active = context.activationRecord.active
  if (!active) {
    return null
  }
  return readManagedLanydSlotReadiness({
    conn: context.connection,
    host: context.host,
    remoteHome: context.remoteHome,
    remoteInstallDir: managedLanydInstallDir(context, active)
  })
}

async function readActiveSlotBoundPort(
  input: LanydTunnelPortInput,
  options?: { refreshSshAuthSock?: boolean }
): Promise<number | null> {
  if (!input.environment.lanydDeployment) {
    return null
  }
  const context = await resolveLanydRemoteContext(input.target, input.connection)
  if (options?.refreshSshAuthSock) {
    await refreshManagedLanydSshAuthSock(context)
  }
  const active = context.activationRecord.active
  if (!active) {
    return null
  }
  const remoteInstallDir = managedLanydInstallDir(context, active)
  // Prefer the active slot's live runtime metadata so a restarted server or stale readiness never pins an obsolete port.
  try {
    const livePort = await readLiveRuntimeMetadataPort(context, remoteInstallDir)
    if (livePort !== null) {
      return livePort
    }
  } catch {
    // Fall back to the slot readiness file when live metadata probing fails.
  }
  const readiness = await readManagedLanydSlotReadiness({
    conn: context.connection,
    host: context.host,
    remoteHome: context.remoteHome,
    remoteInstallDir
  })
  return readiness ? lanydBoundPort(readiness) : null
}

export async function resolveManagedLanydTunnelPort(input: LanydTunnelPortInput): Promise<number> {
  const access = getRuntimeSshAccess(input.environment)
  if (!access) {
    throw new Error('Managed lanyd environment is missing its SSH tunnel dependency.')
  }
  try {
    return (await readActiveSlotBoundPort(input, { refreshSshAuthSock: true })) ?? access.remotePort
  } catch (error) {
    // Post-forward identity validation still detects a wrong server when falling back.
    console.warn(
      '[ssh] Could not read the managed Lany Agent server port; trying the preferred one:',
      error
    )
    return access.remotePort
  }
}

/** Missing or unreadable published ports never justify moving an existing tunnel. */
export async function readManagedLanydPublishedPort(
  input: LanydTunnelPortInput
): Promise<number | null> {
  try {
    return await readActiveSlotBoundPort(input)
  } catch {
    return null
  }
}

/** The server key the active slot offers to new pairings; null when unpublished or unreadable. */
export async function readManagedLanydPublishedKey(
  input: LanydTunnelPortInput
): Promise<string | null> {
  if (!input.environment.lanydDeployment) {
    return null
  }
  try {
    const readiness = await readActiveManagedLanydReadiness(input)
    return readiness?.pairing.available
      ? (parsePairingCode(readiness.pairing.url)?.publicKeyB64 ?? null)
      : null
  } catch {
    return null
  }
}
