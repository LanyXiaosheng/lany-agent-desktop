import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { access, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { createElectronHomeIsolation } from '../electron-fixtures/electron-home-isolation'

const execFileAsync = promisify(execFile)
const RUNTIME_METADATA_FILE = 'lany-runtime.json'
let lanyDevUserDataPath: string | null = null
let lanyServeProcess: ChildProcess | null = null
let lanyServeStdout = ''
let lanyServeStderr = ''

export type CliResult = {
  stdout: string
  stderr: string
}

type RunLanyCliOptions = {
  retryMissingRuntimeMetadata?: boolean
}

export async function runLanyCli(
  args: string[],
  options: RunLanyCliOptions = {}
): Promise<CliResult> {
  try {
    return await runLanyCliOnce(args)
  } catch (error) {
    if (
      options.retryMissingRuntimeMetadata !== false &&
      isMissingRuntimeMetadataError(args, error)
    ) {
      // Windows can lose the dev runtime while launching the fixture app; reopen once before the desktop action.
      await ensureLanyRuntimeLaunched()
      return await runLanyCliOnce(args)
    }
    throw error
  }
}

async function runLanyCliOnce(args: string[]): Promise<CliResult> {
  const devCli = join(process.cwd(), 'config/scripts/development/launch/lany-dev.mjs')
  const command = process.env.LANY_COMPUTER_CLI ?? process.execPath
  const cliArgs = process.env.LANY_COMPUTER_CLI ? args : [devCli, ...args]
  const env = process.env.LANY_COMPUTER_CLI
    ? { ...process.env }
    : await createComputerE2ERuntimeEnv()
  try {
    const result = await execFileAsync(command, cliArgs, {
      env,
      maxBuffer: 20 * 1024 * 1024
    })
    return { stdout: result.stdout, stderr: result.stderr }
  } catch (error) {
    if (error && typeof error === 'object' && 'stdout' in error && 'stderr' in error) {
      const output = error as { message: string; stdout: string; stderr: string }
      throw new Error(`${output.message}\nstdout:\n${output.stdout}\nstderr:\n${output.stderr}`)
    }
    throw error
  }
}

export async function ensureLanyRuntimeLaunched(): Promise<void> {
  if (!process.env.LANY_COMPUTER_CLI && process.platform === 'win32') {
    await ensureLanyRuntimeServed()
    return
  }
  await runLanyCli(['open', '--json'], { retryMissingRuntimeMetadata: false })
  await waitForLanyRuntimeReady()
}

export async function stopLanyRuntime(): Promise<void> {
  const processToStop = lanyServeProcess
  if (!processToStop?.pid) {
    return
  }
  lanyServeProcess = null
  if (process.platform === 'win32') {
    try {
      await execFileAsync('taskkill.exe', ['/PID', String(processToStop.pid), '/T', '/F'])
    } catch {
      // The foreground test runtime may already have exited.
    }
    return
  }
  processToStop.kill()
}

export function parseJsonOutput<T>(stdout: string): T {
  return JSON.parse(stdout) as T
}

async function getComputerE2eLanyDevUserDataPath(): Promise<string> {
  if (!lanyDevUserDataPath) {
    // Use a fresh profile so a retained dev runtime cannot execute stale provider code.
    lanyDevUserDataPath = await mkdtemp(join(tmpdir(), 'lany-computer-runtime-'))
  }
  return lanyDevUserDataPath
}

async function waitForLanyRuntimeReady(): Promise<void> {
  const userDataPath = await getComputerE2eLanyDevUserDataPath()
  const metadataPath = join(userDataPath, RUNTIME_METADATA_FILE)
  const deadline = Date.now() + 15000
  let lastError: unknown = null

  while (Date.now() < deadline) {
    try {
      await access(metadataPath)
      const status = parseJsonOutput<{
        result: { runtime: { reachable: boolean } }
      }>((await runLanyCli(['status', '--json'], { retryMissingRuntimeMetadata: false })).stdout)
      if (status.result.runtime.reachable) {
        return
      }
    } catch (error) {
      lastError = error
    }
    await delay(250)
  }

  const detail = [
    lastError instanceof Error ? `Last error: ${lastError.message}` : null,
    lanyServeStdout.trim() ? `serve stdout: ${lanyServeStdout.trim()}` : null,
    lanyServeStderr.trim() ? `serve stderr: ${lanyServeStderr.trim()}` : null
  ]
    .filter(Boolean)
    .join(' ')
  throw new Error(`Lany Agent runtime metadata was not ready at ${metadataPath}.${detail}`)
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function ensureLanyRuntimeServed(): Promise<void> {
  if (!lanyServeProcess || lanyServeProcess.exitCode !== null) {
    const devCli = join(process.cwd(), 'config/scripts/development/launch/lany-dev.mjs')
    const env = await createComputerE2ERuntimeEnv()
    lanyServeStdout = ''
    lanyServeStderr = ''
    lanyServeProcess = spawn(process.execPath, [devCli, 'serve', '--no-pairing', '--json'], {
      env,
      windowsHide: true
    })
    lanyServeProcess.stdout?.on('data', (chunk) => {
      lanyServeStdout += String(chunk)
    })
    lanyServeProcess.stderr?.on('data', (chunk) => {
      lanyServeStderr += String(chunk)
    })
    lanyServeProcess.once('exit', () => {
      lanyServeProcess = null
    })
    process.once('exit', () => {
      lanyServeProcess?.kill()
    })
  }
  await waitForLanyRuntimeReady()
}

async function createComputerE2ERuntimeEnv(): Promise<NodeJS.ProcessEnv> {
  const userDataDir =
    process.env.LANY_DEV_USER_DATA_PATH ?? (await getComputerE2eLanyDevUserDataPath())
  // Strip ELECTRON_RUN_AS_NODE or the Electron child runs as plain Node.
  const { ELECTRON_RUN_AS_NODE: _electronRunAsNode, ...inheritedEnv } = process.env
  void _electronRunAsNode
  const isolation = createElectronHomeIsolation({
    inheritedEnv,
    launchEnv: {},
    extraEnv: {},
    userDataDir
  })
  return {
    ...isolation.env,
    // Keep CLI and Electron on the same runtime metadata while fixture HOME/Codex isolation remains in force.
    LANY_DEV_USER_DATA_PATH: userDataDir
  }
}

function isMissingRuntimeMetadataError(args: string[], error: unknown): boolean {
  if (args[0] !== 'computer') {
    return false
  }
  if (!error || typeof error !== 'object' || !('message' in error)) {
    return false
  }
  const message = String((error as { message?: unknown }).message)
  return (
    message.includes('"code": "runtime_unavailable"') &&
    message.includes('Could not read Lany Agent runtime metadata')
  )
}
