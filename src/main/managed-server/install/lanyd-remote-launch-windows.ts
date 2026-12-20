// Win32-OpenSSH kills session jobs; require native breakaway without WMI/PowerShell, then record PID plus creation time.
import {
  LANYD_WINDOWS_BREAKAWAY_CONTRACT,
  parseWindowsBreakawayLaunchReport,
  WINDOWS_BREAKAWAY_ENV_FLAG,
  WINDOWS_BREAKAWAY_LAUNCH_FLAG,
  WINDOWS_BREAKAWAY_PROCESS_FILE_FLAG,
  WINDOWS_BREAKAWAY_STDERR_FLAG,
  WINDOWS_BREAKAWAY_STDERR_KEEP_PREVIOUS_FLAG,
  WINDOWS_BREAKAWAY_STDOUT_FLAG
} from '../../../shared/remote-runtime/lanyd-lifecycle/windows-breakaway-launch'
import { joinRemotePath, type RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import {
  lanydWindowsNodeCommandLine,
  lanydWindowsSlotOpCommand,
  readLanydWindowsEncodedAnswer
} from './lanyd-remote-windows-node'
import {
  LANYD_WINDOWS_ENTRY_MARKER,
  LANYD_WINDOWS_RUNTIME_MARKER
} from '../host-state/lanyd-windows-host-script'
import {
  LANYD_LOG_FILENAME,
  LANYD_READINESS_FILENAME,
  LANYD_WINDOWS_PROCESS_FILENAME
} from './lanyd-remote-host-support'
import { lanydManagedLaunchEnv, type LanydLaunchSpec } from './lanyd-remote-launch'
import { LANYD_WINDOWS_LAUNCH_REFUSED_CODE } from '../../lanyd/diagnostics/lanyd-host-unavailable'

export class LanydWindowsLaunchRefusedError extends Error {
  readonly code = LANYD_WINDOWS_LAUNCH_REFUSED_CODE
  constructor(reason: string) {
    super(
      `The Windows host refused to start lanyd outside the SSH session (${reason}). lanyd needs ` +
        'a job that allows breakaway and a slot with the process-tree launcher; it never falls ' +
        'back to WMI.'
    )
    this.name = 'LanydWindowsLaunchRefusedError'
  }
}

/** The launcher reported that it could not start lanyd. */
export class LanydWindowsLaunchFailedError extends Error {
  constructor(detail: string) {
    super(`lanyd's Windows launcher did not start the candidate: ${detail}.`)
    this.name = 'LanydWindowsLaunchFailedError'
  }
}

/** Resolve pinned slot runtime and remove stale instance-stop intent before launch. */
export function windowsLanydLaunchRuntimeCommand(
  host: RemoteHostPlatform,
  slotDir: string
): string {
  return lanydWindowsSlotOpCommand(host, slotDir, 'slot-runtime', [slotDir, 'clear-stop-request'])
}

export function readWindowsLanydSlotRuntime(output: string): string {
  const runtime = readLanydWindowsEncodedAnswer(output, LANYD_WINDOWS_RUNTIME_MARKER)
  if (!runtime) {
    throw new Error('The Windows host did not name the runtime this lanyd slot needs.')
  }
  return runtime
}

/** Older host scripts omit entry, implying the legacy single-file launcher. */
export function readWindowsLanydSlotEntry(
  output: string,
  host: RemoteHostPlatform,
  slotDir: string
): string {
  return (
    readLanydWindowsEncodedAnswer(output, LANYD_WINDOWS_ENTRY_MARKER) ??
    joinRemotePath(host, slotDir, 'lanyd.js')
  )
}

export function windowsLanydLaunchCommand(
  host: RemoteHostPlatform,
  spec: LanydLaunchSpec,
  slotRuntime: string,
  slotEntry = joinRemotePath(host, spec.remoteInstallDir, 'lanyd.js')
): string {
  const dir = spec.remoteInstallDir
  return lanydWindowsNodeCommandLine(slotRuntime, [
    ...(slotEntry ? [slotEntry] : []),
    WINDOWS_BREAKAWAY_LAUNCH_FLAG,
    // CREATE_ALWAYS removes stale readiness before the launcher returns.
    WINDOWS_BREAKAWAY_STDOUT_FLAG,
    joinRemotePath(host, dir, LANYD_READINESS_FILENAME),
    WINDOWS_BREAKAWAY_STDERR_FLAG,
    joinRemotePath(host, dir, LANYD_LOG_FILENAME),
    // Preserve previous stderr for crash diagnosis across restart.
    WINDOWS_BREAKAWAY_STDERR_KEEP_PREVIOUS_FLAG,
    WINDOWS_BREAKAWAY_PROCESS_FILE_FLAG,
    joinRemotePath(host, dir, LANYD_WINDOWS_PROCESS_FILENAME),
    WINDOWS_BREAKAWAY_ENV_FLAG,
    `LANY_VERSION=${spec.fullVersion}`,
    WINDOWS_BREAKAWAY_ENV_FLAG,
    `LANY_USER_DATA=${spec.userDataDir}`,
    ...lanydManagedLaunchEnv(spec).flatMap(([name, value]) => [
      WINDOWS_BREAKAWAY_ENV_FLAG,
      `${name}=${value}`
    ]),
    LANYD_WINDOWS_BREAKAWAY_CONTRACT.argsFlag,
    '--json',
    '--bind',
    spec.bindHost,
    '--port',
    String(spec.port)
  ])
}

export function hasWindowsLanydLaunchReport(output: string): boolean {
  return parseWindowsBreakawayLaunchReport(LANYD_WINDOWS_BREAKAWAY_CONTRACT, output) !== null
}

/** Return launched PID or surface native-breakaway refusal/failure. */
export function readWindowsLanydLaunchReport(output: string): number {
  const report = parseWindowsBreakawayLaunchReport(LANYD_WINDOWS_BREAKAWAY_CONTRACT, output)
  if (report?.method === 'breakaway') {
    return report.pid
  }
  if (report?.method === 'unavailable') {
    throw new LanydWindowsLaunchRefusedError(
      report.step ? `${report.reason} at ${report.step}` : report.reason
    )
  }
  if (report?.method === 'failed') {
    throw new LanydWindowsLaunchFailedError(
      `${report.reason}${report.step ? ` at ${report.step}` : ''} (code ${String(report.code ?? 0)})`
    )
  }
  throw new Error("lanyd's Windows launcher did not start the candidate: no launch report.")
}
