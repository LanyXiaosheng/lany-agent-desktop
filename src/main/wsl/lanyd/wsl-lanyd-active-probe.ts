/**
 * WSL reads an active slot's liveness, readiness and pid in one guest command; SSH keeps
 * `probeActiveLanydReadiness`'s separate reads. The answers are judged exactly as those are.
 */
import type { LanydHostTarget } from '../../managed-server/install/lanyd-host-transport'
import type { LanydRemoteContext } from '../../managed-server/install/lanyd-remote-context'
import { lanydLivenessProbeCommand } from '../../managed-server/install/lanyd-remote-launch'
import { readLanydReadinessNowCommand } from '../../managed-server/install/lanyd-remote-readiness-wait'
import { execLanydRemote } from '../../managed-server/install/lanyd-remote-runtime-control'
import { LANYD_PID_FILENAME } from '../../managed-server/install/lanyd-remote-host-support'
import { managedLanydInstallDir } from '../../managed-server/lifecycle/lanyd-managed-runtime-context'
import {
  activeLanydReadinessFromOutput,
  assertActiveLanydLive,
  LanydActiveReadinessError
} from '../../managed-server/activation/lanyd-active-readiness'
import { computeLocalLanydBuildHash } from '../../managed-server/install/lanyd-local-build-hash'
import type { ServeReadiness } from '../../server/serve-readiness'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { LANYD_WSL_HOST_ENV } from '../../../shared/remote-runtime/serve-supervisor/lanyd-server-launch-env'
import { execCommand } from '../../ssh/remote-exec/remote-exec-command'
import { joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'

const SECTION_END = '__LANY_WSL_ACTIVE_PROBE_END__'
const WSL_HOST_LAUNCH = '__LANY_WSL_HOST_LAUNCH__'
const OTHER_LAUNCH = '__LANY_OTHER_LAUNCH__'

/**
 * How the serving lanyd was started: by a WSL host (it carries the marker), some other way
 * (usually an SSH host pointed at the distro, #43632), or unknown when its environment is unreadable.
 */
export type WslLanydLaunchMode = 'wsl-host' | 'other' | 'unknown'

type WslContext = LanydRemoteContext<LanydHostTarget>

function pidFile(context: WslContext, fullVersion: string): string {
  return quotePosixShell(
    joinRemotePath(context.host, managedLanydInstallDir(context, fullVersion), LANYD_PID_FILENAME)
  )
}

function pidCommand(context: WslContext, fullVersion: string): string {
  return `cat ${pidFile(context, fullVersion)} 2>/dev/null || true`
}

/**
 * The readiness file says nothing of the launch, so read the process's own environment. An
 * unreadable or empty one (another user's process, a kernel thread) prints nothing: unknown.
 */
function launchModeCommand(context: WslContext, fullVersion: string): string {
  return (
    `lanyd_lp=$(cat ${pidFile(context, fullVersion)} 2>/dev/null); case "$lanyd_lp" in "" | *[!0-9]*) ;; ` +
    `*) lanyd_le=$(tr '\\0' '\\n' 2>/dev/null < "/proc/$lanyd_lp/environ"); ` +
    `if [ -n "$lanyd_le" ]; then if printf '%s\\n' "$lanyd_le" | ` +
    `grep -qx ${quotePosixShell(`${LANYD_WSL_HOST_ENV}=1`)}; then echo ${WSL_HOST_LAUNCH}; ` +
    `else echo ${OTHER_LAUNCH}; fi; fi;; esac`
  )
}

function parseLaunchMode(output: string): WslLanydLaunchMode {
  // A pid file without its newline runs the pid and the answer together.
  return output.includes(WSL_HOST_LAUNCH)
    ? 'wsl-host'
    : output.includes(OTHER_LAUNCH)
      ? 'other'
      : 'unknown'
}

function parsePid(output: string): number | null {
  const pid = Number.parseInt(output, 10)
  return Number.isSafeInteger(pid) && pid > 0 ? pid : null
}

export async function readWslLanydPid(
  context: WslContext,
  fullVersion: string,
  signal?: AbortSignal
): Promise<number | null> {
  return parsePid(
    await execCommand(context.connection, pidCommand(context, fullVersion), { signal })
  )
}

/** Each section ends with a marker on its own line; the newline before it is the probe's own. */
export function wslLanydActiveProbeCommand(context: WslContext, fullVersion: string): string {
  const installDir = managedLanydInstallDir(context, fullVersion)
  const end = `printf '\\n%s\\n' ${SECTION_END}`
  return [
    lanydLivenessProbeCommand(context.host, installDir),
    end,
    readLanydReadinessNowCommand(context.host, installDir),
    end,
    pidCommand(context, fullVersion),
    // Same section as the pid: parsePid reads only its first number.
    launchModeCommand(context, fullVersion)
  ].join('\n')
}

export async function probeWslActiveLanyd(
  context: WslContext,
  localLanydDir: string,
  fullVersion: string,
  signal?: AbortSignal
): Promise<{ readiness: ServeReadiness; pid: number | null; launch: WslLanydLaunchMode }> {
  const output = await execLanydRemote(
    { conn: context.connection, host: context.host, signal },
    wslLanydActiveProbeCommand(context, fullVersion)
  )
  const sections = output.split(`\n${SECTION_END}\n`)
  if (sections.length !== 3) {
    throw new LanydActiveReadinessError(
      'unverifiable',
      `lanyd ${fullVersion} process state is unverifiable.`
    )
  }
  const [liveness = '', readiness = '', pid = ''] = sections
  const expectation = { buildHash: computeLocalLanydBuildHash(localLanydDir), fullVersion }
  assertActiveLanydLive(liveness, expectation)
  return {
    readiness: activeLanydReadinessFromOutput(context.host, readiness, expectation),
    pid: parsePid(pid),
    launch: parseLaunchMode(pid)
  }
}
