import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { constants } from 'node:os'
import { spawnProcess } from '@lany/process-host'
import { isBunCompiledExecutable, resolveLanydInstallRoot } from '../host-runtime/lanyd-app-paths'
import { LANYD_EXIT_CONFIGURATION } from '../serve-startup/lanyd-configuration-exit'
import {
  LANYD_NODE_RUNTIME_MARKER_FILENAME,
  LANYD_SERVER_TARGET_FILENAME,
  LANYD_VERSION_FILENAME,
  lanydNodeRuntimeRelativePath
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { lanydStandaloneExecutable } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-executable'
import { NODE_RUNTIME_PIN, nodeRuntimeAsset } from '../../../shared/node-runtime/node-runtime-pin'

export class LanydBundledRuntimeError extends Error {}
export const LANYD_BUNDLED_LAUNCHER_ENV = 'LANY_BUNDLED_LAUNCHER_CHANNEL'

/** Null for unpackaged entries; reject torn/foreign runtime references in packaged slots. */
export function resolveBundledLanydRuntime(directory: string): string | null {
  const markerPath = join(directory, LANYD_NODE_RUNTIME_MARKER_FILENAME)
  const targetPath = join(directory, LANYD_SERVER_TARGET_FILENAME)
  const hasMarker = existsSync(markerPath)
  const hasTarget = existsSync(targetPath)
  if (!hasMarker && isBunCompiledExecutable()) {
    return join(directory, lanydStandaloneExecutable(process.platform))
  }
  if (!hasMarker && !hasTarget) {
    if (!existsSync(join(directory, LANYD_VERSION_FILENAME))) {
      return null
    }
  }
  if (!hasTarget) {
    throw new LanydBundledRuntimeError('The bundled Lany Agent runtime target is missing')
  }
  if (!hasMarker) {
    throw new LanydBundledRuntimeError('The bundled Lany Agent runtime reference is missing')
  }
  const target = readFileSync(targetPath, 'utf8').trim()
  // Compat targets use the same Node version built for older glibc.
  const asset = nodeRuntimeAsset(target)
  if (!asset) {
    throw new LanydBundledRuntimeError(
      `The bundled Lany Agent runtime target is invalid: ${target}`
    )
  }
  const executableSha256 = readFileSync(markerPath, 'utf8').trim()
  // Validate the exact runtime pin: this marker becomes a path segment.
  if (executableSha256 !== asset.executableSha256) {
    throw new LanydBundledRuntimeError(
      `The bundled Lany Agent runtime reference does not name Node ${NODE_RUNTIME_PIN.version}`
    )
  }
  const runtime = join(directory, ...lanydNodeRuntimeRelativePath(target, executableSha256))
  if (!existsSync(runtime)) {
    throw new LanydBundledRuntimeError('The bundled Lany Agent runtime is missing')
  }
  return runtime
}

export function resolveBundledLanydSlot(script = process.argv[1]): string {
  return resolveLanydInstallRoot(
    isBunCompiledExecutable(script) ? script : script && realpathSync(script)
  )
}

export function isRunningAsBundledLanydRuntime(directory: string): boolean {
  const runtime = resolveBundledLanydRuntime(directory)
  return runtime !== null && realpathSync(process.execPath) === realpathSync(runtime)
}

/** Reject substituted runtimes before opening profile state. */
export function assertLanydServerRuntime(): void {
  if (isBunCompiledExecutable()) {
    return
  }
  if (Number(process.versions.node.split('.')[0]) < 24) {
    throw new LanydBundledRuntimeError('The Lany Agent server requires Node.js 24 or newer')
  }
  const directory = resolveBundledLanydSlot()
  const runtime = resolveBundledLanydRuntime(directory)
  if (runtime && !isRunningAsBundledLanydRuntime(directory)) {
    throw new LanydBundledRuntimeError(
      'Start the Lany Agent server with its bundled Node.js runtime'
    )
  }
  if (runtime && process.versions.node !== NODE_RUNTIME_PIN.version) {
    throw new LanydBundledRuntimeError(
      `The bundled Lany Agent runtime must be Node ${NODE_RUNTIME_PIN.version}`
    )
  }
}

/** Hand old service commands to pinned Node before they can open profile state. */
export function handoffToBundledLanyd(): boolean {
  const script = process.argv[1]
  if (!script) {
    return false
  }
  const entry = realpathSync(script)
  const runtime = resolveBundledLanydRuntime(dirname(entry))
  if (!runtime) {
    return false
  }
  if (realpathSync(process.execPath) === realpathSync(runtime)) {
    if (process.versions.node !== NODE_RUNTIME_PIN.version) {
      throw new LanydBundledRuntimeError(
        `The bundled Lany Agent runtime must be Node ${NODE_RUNTIME_PIN.version}`
      )
    }
    return false
  }
  const child = spawnProcess({
    program: runtime,
    args: [entry, ...process.argv.slice(2)],
    env: { ...process.env, [LANYD_BUNDLED_LAUNCHER_ENV]: '1' },
    // Detach so Windows child jobs cannot kill the runtime before launcher-disconnect cleanup.
    detached: true,
    stdio: ['inherit', 'inherit', 'inherit', 'ipc']
  })
  // Node resets nohup; stop through INT/TERM or owner loss instead.
  const ignoreHangup = (): void => {}
  if (process.platform !== 'win32') {
    process.on('SIGHUP', ignoreHangup)
  }
  const forwards = (['SIGINT', 'SIGTERM'] as const).map((signal) => {
    const forward = (): void => {
      if (process.platform === 'win32') {
        // Detached Windows children have their own console; disconnect allows durable shutdown.
        if (child.connected) {
          child.disconnect()
        }
      } else {
        child.kill(signal)
      }
    }
    process.on(signal, forward)
    return { signal, forward }
  })
  const cleanup = (): void => {
    process.off('SIGHUP', ignoreHangup)
    for (const { signal, forward } of forwards) {
      process.off(signal, forward)
    }
  }
  child.once('error', (error) => {
    cleanup()
    console.error('lanyd: could not start the bundled runtime:', error.message)
    process.exit(LANYD_EXIT_CONFIGURATION)
  })
  child.once('exit', (code, signal) => {
    cleanup()
    if (signal && process.platform !== 'win32') {
      process.kill(process.pid, signal)
      return
    }
    process.exit(code ?? (signal ? 128 + constants.signals[signal] : 1))
  })
  return true
}
