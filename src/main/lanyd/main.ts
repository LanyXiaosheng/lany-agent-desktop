import '../memory/host-malloc-tunables-claim'
import { dropInheritedOrcaIdentityEnv } from '../ipc/pty/host-env/inherited-lany-identity-env'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import process from 'node:process'
import {
  ORCAD_VERSION,
  ORCAD_VERSION_FILENAME
} from '../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { installSiblingDir } from '../../shared/runtime/install-sibling-require'
import { main } from './serve-startup/lanyd-command-startup'
import { resolveOrcadExitCode } from './serve-startup/lanyd-exit-code'
import { reserveServeStdoutForReadiness } from '../server/serve-stdout-boundary'
import {
  evaluateOrcadNativePreflightReport,
  runOrcadNativePreflightVerdict
} from './native-runtime/lanyd-native-preflight'
import {
  ORCAD_PROFILE_PREFLIGHT_FLAG,
  ORCAD_STARTUP_PREFLIGHT_FLAG
} from '../../shared/remote-runtime/lanyd-distribution/lanyd-profile-preflight'
import { onNodePtyLoadFailure } from '../providers/pty/node-pty-load-failure'
import {
  confirmBundledOrcadStartupQualified,
  discardBundledOrcadStartupQualification,
  forgetBundledOrcadStartupQualification,
  preflightBundledOrcadStartup,
  runOrcadProfilePreflight
} from './runtime-launch/lanyd-profile-preflight'
import { assertOrcadServerRuntime } from './runtime-launch/lanyd-bundled-runtime'
import {
  formatOrcadNativePreflightReport,
  ORCAD_NATIVE_PREFLIGHT_FLAG
} from '../../shared/remote-runtime/lanyd-distribution/lanyd-native-preflight-report'
import {
  ORCAD_CANCEL_MANAGED_STOP_FLAG,
  ORCAD_COMPLETE_MANAGED_STOP_FLAG
} from '../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import {
  ORCAD_WINDOWS_BREAKAWAY_CONTRACT,
  WINDOWS_BREAKAWAY_LAUNCH_FLAG
} from '../../shared/remote-runtime/lanyd-lifecycle/windows-breakaway-launch'
import { runWindowsBreakawayLaunchIfRequested } from './runtime-launch/windows-breakaway-launcher'
import { parseArgs } from './serve-startup/lanyd-command-arguments'
import { ORCAD_RECLAIM_STALE_LOCK_FLAG } from '../../shared/remote-runtime/lanyd-lifecycle/lanyd-stale-lock-reclaim'
import { installFatalSignalListenerGuard } from '../crash-reporting/fatal-signal-listener-guard'
import { probeRustPtyHostReadiness } from '../pty/rust-pty-host/rust-pty-binary-path'
import { ORCAD_STARTUP_FAILURE_PREFIX } from '../../shared/remote-runtime/lanyd-lifecycle/lanyd-startup-failure'

// A fatal V8 trap must crash, never spin on a JS fault-signal listener.
installFatalSignalListenerGuard()
// Clear inherited pane/agent identity before any mode can spawn.
dropInheritedOrcaIdentityEnv()

function failStartup(error: unknown): void {
  console.error(ORCAD_STARTUP_FAILURE_PREFIX, error)
  // Distinguish configuration refusals so supervisors cannot restart-spin on them.
  process.exit(resolveOrcadExitCode(error))
}

// A resolved plain-Node module graph proves the build guard; skip probes, ports and data-root locks.
if (process.argv.includes('--lanyd-smoke-load-check')) {
  // Activation loads lazily at startup; load it here so the guard still covers its graph.
  void import('../backend/core-runtime-activation').then(() => process.exit(0), failStartup)
} else if (process.argv[2] === '--lanyd-structured-provider-load-check') {
  // One-shot launch and stop commands must skip server startup and preflights.
  void import('./native-runtime/lanyd-structured-provider-smoke')
    .then(({ smokeLoadOrcadStructuredProviders }) => smokeLoadOrcadStructuredProviders())
    .then(() => process.exit(0))
    .catch(failStartup)
} else if (process.argv[2] === WINDOWS_BREAKAWAY_LAUNCH_FLAG) {
  runWindowsBreakawayLaunchIfRequested(ORCAD_WINDOWS_BREAKAWAY_CONTRACT, process.argv)
} else if (
  process.argv[2] === ORCAD_COMPLETE_MANAGED_STOP_FLAG ||
  process.argv[2] === ORCAD_CANCEL_MANAGED_STOP_FLAG
) {
  void import('./host-lifecycle/managed-stop/lanyd-managed-stop-command').then(
    ({ runOrcadManagedStopCommandAndExit }) =>
      runOrcadManagedStopCommandAndExit(process.argv.slice(2))
  )
} else if (process.argv[2] === ORCAD_RECLAIM_STALE_LOCK_FLAG) {
  void import('./instance-lock/lanyd-stale-lock-reclaim').then(
    ({ runOrcadStaleLockReclaimCommandAndExit }) =>
      runOrcadStaleLockReclaimCommandAndExit(process.argv.slice(2))
  )
} else {
  startOrcadProcess()
}

async function readOrcadCliVersion(): Promise<string> {
  try {
    const raw = (
      await readFile(join(installSiblingDir(dirname(__filename)), ORCAD_VERSION_FILENAME), 'utf8')
    ).trim()
    if (raw) {
      return raw
    }
  } catch {
    // Fall back to the compiled version constant when `.version` is absent (dev runs).
  }
  return ORCAD_VERSION
}

function startOrcadProcess(): void {
  try {
    const argv = process.argv.slice(2)
    if ((argv.includes('--version') || argv.includes('-v')) && parseArgs(argv).version) {
      void readOrcadCliVersion().then((version) => {
        process.stdout.write(`${version}\n`)
        process.exit(0)
      }, failStartup)
      return
    }
    if ((argv.includes('--help') || argv.includes('-h')) && parseArgs(argv).help) {
      void main(argv).catch(failStartup)
      return
    }
    assertOrcadServerRuntime()
    const flag = process.argv[2]
    if (flag === ORCAD_NATIVE_PREFLIGHT_FLAG && process.argv.length === 3) {
      void evaluateOrcadNativePreflightReport()
        .then(({ status, reason }) => {
          const report = formatOrcadNativePreflightReport(status, reason)
          process.stdout.write(`${report}\n`, () => process.exit(0))
        })
        .catch(failStartup)
    } else if (
      (flag === ORCAD_STARTUP_PREFLIGHT_FLAG && process.argv.length === 4) ||
      (flag === ORCAD_PROFILE_PREFLIGHT_FLAG &&
        (process.argv.length === 4 || process.argv.length === 5))
    ) {
      void runOrcadProfilePreflight(process.argv[3], {
        nativeFeatures: flag === ORCAD_PROFILE_PREFLIGHT_FLAG,
        servedUserDataPath: process.argv[4]
      })
        // The owner reads EOF; lingering native handles must not keep this probe alive.
        .then(() => process.stdout.write('', () => process.exit(0)))
        .catch(failStartup)
    } else {
      // Stdout is the readiness API; send incidental diagnostics to stderr.
      reserveServeStdoutForReadiness()
      void preflightBundledOrcadStartup()
        .then(async (qualified) => {
          onNodePtyLoadFailure(() => void discardBundledOrcadStartupQualification())
          // Probe before deferred node-pty loading can crash this process; skip when a slot already
          // qualified on this unchanged host or the Rust lany-terminal-host binary passes its probe.
          const rustPtyHost = qualified ? 'ready' : await probeRustPtyHostReadiness()
          if (
            runOrcadNativePreflightVerdict({ qualified: rustPtyHost === 'ready', rustPtyHost }) !==
            'ok'
          ) {
            forgetBundledOrcadStartupQualification()
          }
          return main()
        })
        .then(confirmBundledOrcadStartupQualified)
        .catch(failStartup)
    }
  } catch (error) {
    failStartup(error)
  }
}
