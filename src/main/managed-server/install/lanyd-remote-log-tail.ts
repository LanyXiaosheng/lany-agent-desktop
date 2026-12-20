// Decorate logged errors with a bounded redacted host tail, never telemetry; missing host evidence preserves the original failure.
import { redactString } from '../../../shared/observability/redactor'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { LANYD_LOG_FILENAME } from './lanyd-remote-host-support'
import { execCommand } from '../../ssh/remote-exec/remote-exec-command'
import {
  isWindowsRemoteHost,
  joinRemotePath,
  type RemoteHostPlatform
} from '../../ssh/remote-host/ssh-remote-platform'
import {
  lanydWindowsSlotOpCommand,
  readLanydWindowsEncodedAnswer
} from './lanyd-remote-windows-node'
import { LANYD_WINDOWS_LOG_TAIL_MARKER } from '../host-state/lanyd-windows-host-script'
import type { LanydRemoteExecTarget } from './lanyd-remote-runtime-control'

export const LANYD_LOG_TAIL_LINES = 40
export const LANYD_LOG_TAIL_MAX_BYTES = 8 * 1024
// Error decoration must not add an unbounded delay.
const LANYD_LOG_TAIL_TIMEOUT_MS = 10_000

export function lanydLogTailCommand(host: RemoteHostPlatform, slotDir: string): string {
  const log = joinRemotePath(host, slotDir, LANYD_LOG_FILENAME)
  if (isWindowsRemoteHost(host)) {
    return lanydWindowsSlotOpCommand(host, slotDir, 'log-tail', [
      log,
      String(LANYD_LOG_TAIL_MAX_BYTES)
    ])
  }
  return `tail -c ${LANYD_LOG_TAIL_MAX_BYTES} ${quotePosixShell(log)} 2>/dev/null || true`
}

export function parseLanydLogTail(host: RemoteHostPlatform, output: string): string | null {
  const raw = isWindowsRemoteHost(host)
    ? (readLanydWindowsEncodedAnswer(output, LANYD_WINDOWS_LOG_TAIL_MARKER) ?? '')
    : output
  const bounded = Buffer.from(raw, 'utf8').subarray(-LANYD_LOG_TAIL_MAX_BYTES).toString('utf8')
  const lines = bounded.replace(/\s+$/u, '').split(/\r?\n/u).slice(-LANYD_LOG_TAIL_LINES)
  const tail = redactString(lines.join('\n'))
  return tail.trim() ? tail : null
}

async function readLanydLogTail(
  target: LanydRemoteExecTarget,
  slotDir: string
): Promise<string | null> {
  try {
    // Observe cancellation failures without reusing the already-aborted request signal.
    const output = await execCommand(target.conn, lanydLogTailCommand(target.host, slotDir), {
      wrapCommand: target.host.commandDialect !== 'powershell',
      timeoutMs: LANYD_LOG_TAIL_TIMEOUT_MS
    })
    return parseLanydLogTail(target.host, output)
  } catch (error) {
    console.warn('[ssh] Could not read the lanyd.log tail:', error)
    return null
  }
}

export async function withLanydLogTail(
  target: LanydRemoteExecTarget,
  slotDir: string,
  message: string
): Promise<string> {
  const tail = await readLanydLogTail(target, slotDir)
  return tail ? `${message}\nLast lines of lanyd.log:\n${tail}` : message
}
