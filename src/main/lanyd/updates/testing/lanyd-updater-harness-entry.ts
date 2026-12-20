// Proof-rig entry only, never built into a release: the server entry plus the updater wiring that
// production startup does not have yet. P12 moves this registration into the real entry.
import process from 'node:process'
import { LANYD_MANAGED_ACTIVATION_ROOT_ENV } from '../../../../shared/remote-runtime/serve-supervisor/lanyd-managed-launch-env'
import { LANY_SERVE_APPIMAGE_ENV } from '../../../../shared/remote-runtime/serve-supervisor/lanyd-server-launch-env'
import { resolveUserDataPath } from '../../host-runtime/lanyd-app-paths'
import { setLanydBeforeStartHook } from '../../serve-startup/lanyd-command-startup'
import { configureLanydRemoteUpdaterForLaunch } from '../lanyd-remote-updater-eligibility'

setLanydBeforeStartHook((launch) =>
  configureLanydRemoteUpdaterForLaunch(
    {
      platform: process.platform,
      arch: process.arch,
      supervisorOwned: launch.supervisorOwned,
      managed: Boolean(process.env[LANYD_MANAGED_ACTIVATION_ROOT_ENV]),
      appImage: Boolean(process.env[LANY_SERVE_APPIMAGE_ENV])
    },
    {
      userDataPath: resolveUserDataPath(),
      installRoot: launch.installRoot,
      getShutdownTrigger: launch.getShutdownTrigger
    }
  )
)
// After the registration: the entry starts the server as it loads.
void import('../../main')
