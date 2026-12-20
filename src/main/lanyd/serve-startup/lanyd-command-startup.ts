import { startLanyd } from '../host-runtime/lanyd-entry'
import process from 'node:process'
import { LANYD_MANAGED_ACTIVATION_ROOT_ENV } from '../../../shared/remote-runtime/serve-supervisor/lanyd-managed-launch-env'
import { LANY_SERVE_APPIMAGE_ENV } from '../../../shared/remote-runtime/serve-supervisor/lanyd-server-launch-env'
import { LANY_SERVE_SUPERVISED_ENV } from '../../../shared/remote-runtime/serve-supervisor/serve-supervised-terminal-durability'
import { resolveLanydInstallRoot, resolveUserDataPath } from '../host-runtime/lanyd-app-paths'
import { configureLanydRemoteUpdaterForLaunch } from '../updates/lanyd-remote-updater-eligibility'
import { LANYD_USAGE, parseArgs } from './lanyd-command-arguments'
import {
  installLanydShutdownSignals,
  type LanydShutdownTrigger
} from '../host-lifecycle/lanyd-lifecycle'
import { installLanydProcessErrorGuards } from '../host-lifecycle/lanyd-process-error-guards'
import { installLanydStopRequestListeners } from '../host-lifecycle/managed-stop/lanyd-stop-request-listener'
import { prepareLanydManagedStop } from '../host-lifecycle/managed-stop/lanyd-managed-stop-admission'
import { LANYD_MANAGED_STOP_PREPARE_DEADLINE_MS } from '../host-lifecycle/managed-stop/lanyd-stop-deadlines'
import { stopLanydAfterStartup } from '../host-lifecycle/lanyd-stop-after-startup'
import { takeLanydSupervisorChannel } from '../host-lifecycle/lanyd-supervisor-channel'
import { bindLanydIdleShutdown } from '../host-lifecycle/idle-exit/lanyd-managed-idle-exit-host'

export type LanydLaunch = {
  /** A supervisor that performs cutovers holds this server's IPC channel. */
  supervisorOwned: boolean
  installRoot: string
  getShutdownTrigger: () => LanydShutdownTrigger | null
}

const defaultBeforeStart = (launch: LanydLaunch): Promise<unknown> =>
  configureLanydRemoteUpdaterForLaunch(
    {
      platform: process.platform,
      arch: process.arch,
      supervisorOwned: launch.supervisorOwned,
      supervised: process.env[LANY_SERVE_SUPERVISED_ENV] === '1',
      managed: Boolean(process.env[LANYD_MANAGED_ACTIVATION_ROOT_ENV]),
      appImage: Boolean(process.env[LANY_SERVE_APPIMAGE_ENV])
    },
    {
      userDataPath: resolveUserDataPath(),
      installRoot: launch.installRoot,
      getShutdownTrigger: launch.getShutdownTrigger
    }
  )

let beforeStart: ((launch: LanydLaunch) => Promise<unknown>) | null = defaultBeforeStart

/** Runs once before the runtime starts, so RPC never serves without it. */
export function setLanydBeforeStartHook(hook: typeof beforeStart): void {
  beforeStart = hook
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<void> {
  const options = parseArgs(argv)
  if (options.help) {
    console.log(LANYD_USAGE)
    return
  }
  // A supervised child must be stoppable by its supervisor before it can take the profile.
  const supervisor = takeLanydSupervisorChannel()
  if (supervisor.owned && !process.connected) {
    console.error('lanyd: the supervisor is already gone; not starting')
    process.exit(1)
  }
  await supervisor.armed().catch((error: unknown) => {
    console.error(`lanyd: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  })
  const installRoot = resolveLanydInstallRoot()
  let shutdownTrigger: LanydShutdownTrigger | null = null
  await beforeStart?.({
    supervisorOwned: supervisor.owned,
    installRoot,
    getShutdownTrigger: () => shutdownTrigger
  }).catch((error: unknown) => {
    console.warn('[lanyd] A launch hook failed; starting without it', error)
  })
  // Fire-and-forget startup work can reject before its first await completes.
  installLanydProcessErrorGuards(() => shutdownTrigger)
  const startup = startLanyd(options)
  const requestShutdown = installLanydShutdownSignals(() => stopLanydAfterStartup(startup))
  shutdownTrigger = requestShutdown
  const handle = await startup
  // Stop requests must name the runtime/instance established by startup.
  installLanydStopRequestListeners(
    (managedStop) =>
      requestShutdown(
        'stop request',
        undefined,
        0,
        managedStop
          ? {
              run: (signal) =>
                prepareLanydManagedStop(managedStop, undefined, undefined, undefined, signal),
              deadlineMs: LANYD_MANAGED_STOP_PREPARE_DEADLINE_MS
            }
          : undefined
      ),
    {
      installRoot,
      managedStop: handle.managedStop
    }
  )
  bindLanydIdleShutdown(requestShutdown)
}
