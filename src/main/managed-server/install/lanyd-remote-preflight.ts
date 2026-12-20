import { randomUUID } from 'node:crypto'
import { LANYD_NODE_RUNTIME_IDENTITY } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-node-runtime-identity'
import { LANYD_NODE_RUNTIME_MARKER_FILENAME } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { LANYD_STANDALONE_POSIX_EXECUTABLE } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-executable'
import {
  LANYD_PROFILE_PREFLIGHT_FLAG,
  LANYD_PROFILE_PREFLIGHT_TIMEOUT_MS,
  LANYD_RECORD_STARTUP_QUALIFICATION_ENV,
  parseLanydProfilePreflight,
  type LanydPreflightRuntimeIdentity,
  type LanydProfilePreflightResponse
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-profile-preflight'
import { assertPosixLanydHost } from './lanyd-remote-host-support'
import {
  lanydWindowsNodeCommandLine,
  lanydWindowsSlotOpCommand,
  readLanydWindowsEncodedAnswer
} from './lanyd-remote-windows-node'
import { readWindowsLanydSlotEntry } from './lanyd-remote-launch-windows'
import { LANYD_WINDOWS_RUNTIME_MARKER } from '../host-state/lanyd-windows-host-script'
import { lanydNodeSlotRuntimeCommand, selectLanydSlotEntryCommand } from './lanyd-remote-runtime'
import { execCommand, isSshCommandExitError } from '../../ssh/remote-exec/remote-exec-command'
import { SYSTEM_SSH_TRANSPORT_EXIT_CODE } from '../../ssh/system-transport/system-ssh-operation-lifecycle'
import { errorMessage } from '../../../shared/errors/error-message'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import {
  isWindowsRemoteHost,
  joinRemotePath,
  type RemoteHostPlatform
} from '../../ssh/remote-host/ssh-remote-platform'
import type { LanydHostTransport } from './lanyd-host-transport'

/** The preflight timed out or lost its channel before the host answered, so it proves nothing about the host. */
export class LanydPreflightUnansweredError extends Error {
  constructor(cause: unknown) {
    super(errorMessage(cause), { cause })
    this.name = 'LanydPreflightUnansweredError'
  }
}

export function lanydProfilePreflightCommand(
  host: RemoteHostPlatform,
  directory: string,
  nonce: string,
  probeDaemonsUnder?: string,
  recordStartupQualification = false
): string {
  assertPosixLanydHost(host)
  const standalone = quotePosixShell(
    joinRemotePath(host, directory, LANYD_STANDALONE_POSIX_EXECUTABLE)
  )
  // New candidates use either a standalone binary or pinned Node; host Node fallback could mask an incomplete slot.
  const marker = quotePosixShell(
    joinRemotePath(host, directory, LANYD_NODE_RUNTIME_MARKER_FILENAME)
  )
  const launch = [
    'LANY_BACKGROUND_LAUNCH=1',
    ...(recordStartupQualification ? [`${LANYD_RECORD_STARTUP_QUALIFICATION_ENV}=1`] : []),
    '"$lanyd_runtime"',
    '${lanyd_entry:+"$lanyd_entry"}',
    LANYD_PROFILE_PREFLIGHT_FLAG,
    quotePosixShell(nonce),
    ...(probeDaemonsUnder === undefined ? [] : [quotePosixShell(probeDaemonsUnder)])
  ].join(' ')
  return (
    `if [ -x ${standalone} ]; then lanyd_runtime=${standalone}; lanyd_entry=; ` +
    `elif [ -e ${marker} ]; then ${lanydNodeSlotRuntimeCommand(host, directory)}${selectLanydSlotEntryCommand(host, directory)}; ` +
    `else exit 78; fi; unset BUN_BE_BUN BUN_OPTIONS; ${launch}`
  )
}

/** Qualify the candidate; given the served data root, it also names the daemon generations alive there. */
export async function preflightInstalledLanyd(options: {
  conn: LanydHostTransport
  host: RemoteHostPlatform
  remoteInstallDir: string
  probeDaemonsUnder?: string
  /** POSIX only: the candidate records its startup qualification once its full check passes. */
  recordStartupQualification?: boolean
  fullVersion: string
  /** Override for cross-version updates whose bundled Node differs from the running build's pin. */
  expectedRuntimeIdentity?: LanydPreflightRuntimeIdentity
  signal?: AbortSignal
}): Promise<LanydProfilePreflightResponse> {
  const nonce = randomUUID()
  const command = isWindowsRemoteHost(options.host)
    ? await windowsLanydProfilePreflightCommand(options, nonce)
    : lanydProfilePreflightCommand(
        options.host,
        options.remoteInstallDir,
        nonce,
        options.probeDaemonsUnder,
        options.recordStartupQualification
      )
  const output = await execPreflightCommand(options.conn, command, {
    signal: options.signal,
    timeoutMs: LANYD_PROFILE_PREFLIGHT_TIMEOUT_MS,
    wrapCommand: !isWindowsRemoteHost(options.host)
  })
  return parseLanydProfilePreflight(
    output,
    nonce,
    options.expectedRuntimeIdentity ?? [
      LANYD_NODE_RUNTIME_IDENTITY,
      { runtime: 'bun', runtimeVersion: '*' }
    ],
    options.fullVersion
  )
}

async function execPreflightCommand(
  conn: LanydHostTransport,
  command: string,
  options: NonNullable<Parameters<typeof execCommand>[2]>
): Promise<string> {
  const systemSsh = conn.usesSystemSshTransport?.() === true
  try {
    return await execCommand(conn, command, options)
  } catch (error) {
    // Only the remote command's own exit is the host's answer; OpenSSH exits 255 for itself.
    const hostExited =
      isSshCommandExitError(error) &&
      !(systemSsh && error.exitCode === SYSTEM_SSH_TRANSPORT_EXIT_CODE)
    if (hostExited || options.signal?.aborted) {
      throw error
    }
    throw new LanydPreflightUnansweredError(error)
  }
}

// Windows uses plain argv; lanyd opens no window and needs no background-launch environment.
async function windowsLanydProfilePreflightCommand(
  options: {
    conn: LanydHostTransport
    host: RemoteHostPlatform
    remoteInstallDir: string
    probeDaemonsUnder?: string
    signal?: AbortSignal
  },
  nonce: string
): Promise<string> {
  const { host, remoteInstallDir } = options
  const slotAnswer = await execPreflightCommand(
    options.conn,
    lanydWindowsSlotOpCommand(host, remoteInstallDir, 'slot-runtime', [remoteInstallDir]),
    { signal: options.signal, wrapCommand: false }
  )
  const runtime = readLanydWindowsEncodedAnswer(slotAnswer, LANYD_WINDOWS_RUNTIME_MARKER)
  if (!runtime) {
    throw new Error('The Windows host did not name the runtime this lanyd slot needs.')
  }
  const slotEntry = readWindowsLanydSlotEntry(slotAnswer, host, remoteInstallDir)
  return lanydWindowsNodeCommandLine(runtime, [
    ...(slotEntry ? [slotEntry] : []),
    LANYD_PROFILE_PREFLIGHT_FLAG,
    nonce,
    ...(options.probeDaemonsUnder === undefined ? [] : [options.probeDaemonsUnder])
  ])
}
