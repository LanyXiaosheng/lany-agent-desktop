import '../memory/host-malloc-tunables-claim'
import { dropInheritedLanyIdentityEnv } from '../ipc/pty/host-env/inherited-lany-identity-env'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import process from 'node:process'
import {
  LANYD_VERSION,
  LANYD_VERSION_FILENAME
} from '../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { installSiblingDir } from '../../shared/runtime/install-sibling-require'
import { main } from './serve-startup/lanyd-command-startup'
import { resolveLanydExitCode } from './serve-startup/lanyd-exit-code'
import { reserveServeStdoutForReadiness } from '../server/serve-stdout-boundary'
import {
  evaluateLanydNativePreflightReport,
  runLanydNativePreflightVerdict
} from './native-runtime/lanyd-native-preflight'
import {
  LANYD_PROFILE_PREFLIGHT_FLAG,
  LANYD_STARTUP_PREFLIGHT_FLAG
} from '../../shared/remote-runtime/lanyd-distribution/lanyd-profile-preflight'
import { onNodePtyLoadFailure } from '../providers/pty/node-pty-load-failure'
import {
  confirmBundledLanydStartupQualified,
  discardBundledLanydStartupQualification,
  forgetBundledLanydStartupQualification,
  preflightBundledLanydStartup,
  runLanydProfilePreflight
} from './runtime-launch/lanyd-profile-preflight'
import { assertLanydServerRuntime } from './runtime-launch/lanyd-bundled-runtime'
import {
  formatLanydNativePreflightReport,
  LANYD_NATIVE_PREFLIGHT_FLAG
} from '../../shared/remote-runtime/lanyd-distribution/lanyd-native-preflight-report'
import {
  LANYD_CANCEL_MANAGED_STOP_FLAG,
  LANYD_COMPLETE_MANAGED_STOP_FLAG
} from '../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import {
  LANYD_WINDOWS_BREAKAWAY_CONTRACT,
  WINDOWS_BREAKAWAY_LAUNCH_FLAG
} from '../../shared/remote-runtime/lanyd-lifecycle/windows-breakaway-launch'
import { runWindowsBreakawayLaunchIfRequested } from './runtime-launch/windows-breakaway-launcher'
import { parseArgs } from './serve-startup/lanyd-command-arguments'
import { LANYD_RECLAIM_STALE_LOCK_FLAG } from '../../shared/remote-runtime/lanyd-lifecycle/lanyd-stale-lock-reclaim'
import { installFatalSignalListenerGuard } from '../crash-reporting/fatal-signal-listener-guard'
import { probeRustPtyHostReadiness } from '../pty/rust-pty-host/rust-pty-binary-path'
import { LANYD_STARTUP_FAILURE_PREFIX } from '../../shared/remote-runtime/lanyd-lifecycle/lanyd-startup-failure'

// A fatal V8 trap must crash, never spin on a JS fault-signal listener.
installFatalSignalListenerGuard()
// Clear inherited pane/agent identity before any mode can spawn.
dropInheritedLanyIdentityEnv()

function failStartup(error: unknown): void {
  console.error(LANYD_STARTUP_FAILURE_PREFIX, error)
  // Distinguish configuration refusals so supervisors cannot restart-spin on them.
  process.exit(resolveLanydExitCode(error))
}

// A resolved plain-Node module graph proves the build guard; skip probes, ports and data-root locks.
if (process.argv.includes('--lanyd-smoke-load-check')) {
  // Activation loads lazily at startup; load it here so the guard still covers its graph.
  void import('../backend/core-runtime-activation').then(() => process.exit(0), failStartup)
} else if (process.argv[2] === '--lanyd-structured-provider-load-check') {
  // One-shot launch and stop commands must skip server startup and preflights.
  void import('./native-runtime/lanyd-structured-provider-smoke')
    .then(({ smokeLoadLanydStructuredProviders }) => smokeLoadLanydStructuredProviders())
    .then(() => process.exit(0))
    .catch(failStartup)
} else if (process.argv[2] === WINDOWS_BREAKAWAY_LAUNCH_FLAG) {
  runWindowsBreakawayLaunchIfRequested(LANYD_WINDOWS_BREAKAWAY_CONTRACT, process.argv)
} else if (
  process.argv[2] === LANYD_COMPLETE_MANAGED_STOP_FLAG ||
  process.argv[2] === LANYD_CANCEL_MANAGED_STOP_FLAG
) {
  void import('./host-lifecycle/managed-stop/lanyd-managed-stop-command').then(
    ({ runLanydManagedStopCommandAndExit }) =>
      runLanydManagedStopCommandAndExit(process.argv.slice(2))
  )
} else if (process.argv[2] === LANYD_RECLAIM_STALE_LOCK_FLAG) {
  void import('./instance-lock/lanyd-stale-lock-reclaim').then(
    ({ runLanydStaleLockReclaimCommandAndExit }) =>
      runLanydStaleLockReclaimCommandAndExit(process.argv.slice(2))
  )
} else {
  startLanydProcess()
}

async function readLanydCliVersion(): Promise<string> {
  try {
    const raw = (
      await readFile(join(installSiblingDir(dirname(__filename)), LANYD_VERSION_FILENAME), 'utf8')
    ).trim()
    if (raw) {
      return raw
    }
  } catch {
    // Fall back to the compiled version constant when `.version` is absent (dev runs).
  }
  return LANYD_VERSION
}

function startLanydProcess(): void {
  try {
    const argv = process.argv.slice(2)
    if ((argv.includes('--version') || argv.includes('-v')) && parseArgs(argv).version) {
      void readLanydCliVersion().then((version) => {
        process.stdout.write(`${version}\n`)
        process.exit(0)
      }, failStartup)
      return
    }
    if ((argv.includes('--help') || argv.includes('-h')) && parseArgs(argv).help) {
      void main(argv).catch(failStartup)
      return
    }
    assertLanydServerRuntime()
    const flag = process.argv[2]
    if (flag === LANYD_NATIVE_PREFLIGHT_FLAG && process.argv.length === 3) {
      void evaluateLanydNativePreflightReport()
        .then(({ status, reason }) => {
          const report = formatLanydNativePreflightReport(status, reason)
          process.stdout.write(`${report}\n`, () => process.exit(0))
        })
        .catch(failStartup)
    } else if (
      (flag === LANYD_STARTUP_PREFLIGHT_FLAG && process.argv.length === 4) ||
      (flag === LANYD_PROFILE_PREFLIGHT_FLAG &&
        (process.argv.length === 4 || process.argv.length === 5))
    ) {
      void runLanydProfilePreflight(process.argv[3], {
        nativeFeatures: flag === LANYD_PROFILE_PREFLIGHT_FLAG,
        servedUserDataPath: process.argv[4]
      })
        // The owner reads EOF; lingering native handles must not keep this probe alive.
        .then(() => process.stdout.write('', () => process.exit(0)))
        .catch(failStartup)
    } else {
      // Stdout is the readiness API; send incidental diagnostics to stderr.
      reserveServeStdoutForReadiness()
      void preflightBundledLanydStartup()
        .then(async (qualified) => {
          onNodePtyLoadFailure(() => void discardBundledLanydStartupQualification())
          // Probe before deferred node-pty loading can crash this process; skip when a slot already
          // qualified on this unchanged host or the Rust lany-terminal-host binary passes its probe.
          const rustPtyHost = qualified ? 'ready' : await probeRustPtyHostReadiness()
          if (
            runLanydNativePreflightVerdict({ qualified: rustPtyHost === 'ready', rustPtyHost }) !==
            'ok'
          ) {
            forgetBundledLanydStartupQualification()
          }
          return main()
        })
        .then(confirmBundledLanydStartupQualified)
        .catch(failStartup)
    }
  } catch (error) {
    failStartup(error)
  }
}
