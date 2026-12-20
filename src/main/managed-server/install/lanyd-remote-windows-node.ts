// SSH DefaultShell may be cmd.exe or PowerShell; commands must parse identically in both.
import { currentLanydFence } from '../activation/lanyd-activation-fence-scope'
import { LANYD_WINDOWS_FENCE_ARG } from '../host-state/lanyd-windows-host-fence-ops'
import {
  LANYD_NODE_RUNTIME_DIR_PREFIX,
  LANYD_NODE_RUNTIME_WINDOWS_EXECUTABLE,
  LANYD_RUNTIMES_DIRNAME
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import {
  pinnedNodeRuntimeAsset,
  type NodeRuntimeTarget
} from '../../../shared/node-runtime/node-runtime-pin'
import { randomUUID } from 'node:crypto'
import type { LanydHostTransport } from './lanyd-host-transport'
import {
  execCommand,
  isUnconfirmedSshCommandTermination
} from '../../ssh/remote-exec/remote-exec-command'
import { RELAY_REMOTE_DIR } from './remote-install-root'
import {
  joinRemotePath,
  remoteDirname,
  type RemoteHostPlatform
} from '../../ssh/remote-host/ssh-remote-platform'
import { quotePowerShellLiteral as powerShellLiteral } from '../../../shared/shell/launch/powershell-native-argument'
import { LANYD_WINDOWS_COMMAND_LINE_UNSAFE_CODE } from '../../lanyd/diagnostics/lanyd-host-unavailable'
import {
  LANYD_WINDOWS_HOST_SCRIPT,
  LANYD_WINDOWS_HOST_SCRIPT_FILENAME,
  LANYD_WINDOWS_HOST_SCRIPT_PRESENT,
  type LanydWindowsHostOp
} from '../host-state/lanyd-windows-host-script'

const BARE_EXECUTABLE = /^[A-Za-z]:\\[A-Za-z0-9._+~\\-]*$/u
// Leading digits are quoted: PowerShell would read `1e5` as a number and pass `100000`.
const BARE_ARGUMENT = /^[A-Za-z-][A-Za-z0-9._:+=/\\-]*$/u
// cmd.exe expands %; PowerShell expands $, backticks and typographic quotes inside double quotes.
const UNQUOTABLE = /["%$`\r\n\u201C\u201D\u201E\u2018\u2019\u201A\u201B]/u

export class LanydWindowsCommandLineError extends Error {
  readonly code = LANYD_WINDOWS_COMMAND_LINE_UNSAFE_CODE
  constructor(value: string) {
    super(
      `Lany Agent cannot pass ${JSON.stringify(value)} to node.exe on this Windows host: it contains ` +
        'a character cmd.exe or PowerShell would expand.'
    )
    this.name = 'LanydWindowsCommandLineError'
  }
}

function windowsPath(value: string): string {
  return value.replace(/\//gu, '\\')
}

function quotedArgument(value: string): string {
  if (BARE_ARGUMENT.test(value)) {
    return value
  }
  // A trailing backslash would escape the closing quote for CommandLineToArgvW.
  if (value === '' || UNQUOTABLE.test(value) || value.endsWith('\\')) {
    throw new LanydWindowsCommandLineError(value)
  }
  return `"${value}"`
}

function isStandaloneWindowsLanydExecutable(program: string): boolean {
  const lower = program.toLowerCase()
  return lower === 'lanyd.exe' || lower.endsWith('\\lanyd.exe')
}

export function lanydWindowsNodeCommandLine(executable: string, args: readonly string[]): string {
  const program = windowsPath(executable)
  const standalone = isStandaloneWindowsLanydExecutable(program)
  const argv = args.map(quotedArgument)
  if (!standalone && BARE_EXECUTABLE.test(program)) {
    return [program, ...argv].join(' ')
  }
  // The inner line is single-quoted PowerShell inside one double-quoted argument both shells keep.
  for (const value of [program, ...args]) {
    if (UNQUOTABLE.test(value)) {
      throw new LanydWindowsCommandLineError(value)
    }
  }
  // Compiled standalone Bun binaries honor BUN_BE_BUN/BUN_OPTIONS; scrub both across cmd.exe & PowerShell.
  const scrubPrefix = standalone
    ? ['Remove-Item', 'Env:BUN_BE_BUN,Env:BUN_OPTIONS', '-ErrorAction', 'SilentlyContinue;']
    : []
  const inner = [...scrubPrefix, '&', ...[program, ...args].map(powerShellLiteral)].join(' ')
  return `powershell.exe -NoProfile -NonInteractive -Command "${inner}"`
}

export function lanydRemoteBaseDir(host: RemoteHostPlatform, remoteHome: string): string {
  return joinRemotePath(host, remoteHome, RELAY_REMOTE_DIR)
}

export function lanydWindowsBaseDir(host: RemoteHostPlatform, slotDir: string): string {
  return remoteDirname(slotDir, host)
}

export function lanydWindowsPinnedNodePath(host: RemoteHostPlatform, baseDir: string): string {
  const target: NodeRuntimeTarget = host.arch === 'arm64' ? 'win32-arm64' : 'win32-x64'
  return joinRemotePath(
    host,
    baseDir,
    LANYD_RUNTIMES_DIRNAME,
    `${LANYD_NODE_RUNTIME_DIR_PREFIX}${pinnedNodeRuntimeAsset(target).executableSha256}`,
    LANYD_NODE_RUNTIME_WINDOWS_EXECUTABLE
  )
}

function lanydWindowsHostScriptPath(host: RemoteHostPlatform, baseDir: string): string {
  return joinRemotePath(host, baseDir, LANYD_WINDOWS_HOST_SCRIPT_FILENAME)
}

export function lanydWindowsHostOpCommand(
  host: RemoteHostPlatform,
  baseDir: string,
  op: LanydWindowsHostOp,
  args: readonly string[]
): string {
  const fence = currentLanydFence()
  return lanydWindowsNodeCommandLine(lanydWindowsPinnedNodePath(host, baseDir), [
    lanydWindowsHostScriptPath(host, baseDir),
    ...(fence ? [LANYD_WINDOWS_FENCE_ARG, fence.lockDir, fence.token] : []),
    op,
    ...args
  ])
}

export function lanydWindowsSlotOpCommand(
  host: RemoteHostPlatform,
  slotDir: string,
  op: LanydWindowsHostOp,
  args: readonly string[]
): string {
  return lanydWindowsHostOpCommand(host, lanydWindowsBaseDir(host, slotDir), op, args)
}

export function lanydWindowsHomeOpCommand(
  host: RemoteHostPlatform,
  remoteHome: string,
  op: LanydWindowsHostOp,
  args: readonly string[]
): string {
  return lanydWindowsHostOpCommand(host, lanydRemoteBaseDir(host, remoteHome), op, args)
}

const stagedHostScripts = new WeakMap<LanydHostTransport, Set<string>>()

/** Content-addressed scripts publish atomically so concurrent readers never see truncated code. */
export async function installLanydWindowsHostScript(
  target: { conn: LanydHostTransport; host: RemoteHostPlatform; signal?: AbortSignal },
  baseDir: string
): Promise<void> {
  const scriptPath = lanydWindowsHostScriptPath(target.host, baseDir)
  const staged = stagedHostScripts.get(target.conn) ?? new Set<string>()
  stagedHostScripts.set(target.conn, staged)
  if (staged.has(scriptPath)) {
    return
  }
  // Run staged host-script ops rather than inline code.
  const runOp = async (
    script: string,
    op: LanydWindowsHostOp,
    args: string[]
  ): Promise<boolean> => {
    const command = lanydWindowsNodeCommandLine(lanydWindowsPinnedNodePath(target.host, baseDir), [
      script,
      op,
      ...args
    ])
    const answer = await execCommand(target.conn, command, {
      wrapCommand: false,
      signal: target.signal
    }).catch((error: unknown) => {
      if (isUnconfirmedSshCommandTermination(error)) {
        throw error
      }
      return ''
    })
    return answer.trim().split(/\r?\n/u).at(-1) === LANYD_WINDOWS_HOST_SCRIPT_PRESENT
  }
  if (!(await runOp(scriptPath, 'script-present', []))) {
    const partial = `${scriptPath}.${randomUUID()}.partial`
    await target.conn.writeFile(partial, LANYD_WINDOWS_HOST_SCRIPT, {
      hostPlatform: target.host,
      signal: target.signal
    })
    if (!(await runOp(partial, 'script-install', [scriptPath]))) {
      throw new Error(`Could not stage the lanyd host script at ${scriptPath}.`)
    }
  }
  staged.add(scriptPath)
}

export function readLanydWindowsEncodedAnswer(output: string, marker: string): string | null {
  const line = output
    .split(/\r?\n/u)
    .map((candidate) => candidate.trim())
    .findLast((candidate) => candidate === marker || candidate.startsWith(`${marker} `))
  if (line === undefined) {
    return null
  }
  const encoded = line.slice(marker.length).trim()
  if (!/^[A-Za-z0-9+/]*={0,2}$/u.test(encoded)) {
    return null
  }
  return Buffer.from(encoded, 'base64').toString('utf8')
}
