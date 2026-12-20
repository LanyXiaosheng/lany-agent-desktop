import { LANYD_IDLE_TIMEOUT_ENV } from '../lanyd-lifecycle/lanyd-idle-exit-env'
import { LANYD_MANAGED_ACTIVATION_ROOT_ENV } from './lanyd-managed-launch-env'

/** WSL-host launch marker; SSH guests and WSLg retain their original PATH. */
export const LANYD_WSL_HOST_ENV = 'LANY_WSL_LANYD_HOST'

/** Desktop-provided registry ID; guests cannot read it themselves. */
export const LANYD_WSL_DISTRO_GUID_ENV = 'LANY_WSL_DISTRO_GUID'

/** The AppImage file `lany serve` runs from: lanyd's slot has no Electron, so its browser helper launches this. */
export const LANY_SERVE_APPIMAGE_ENV = 'LANY_SERVE_APPIMAGE'

/**
 * What a client puts in a server's launch env. A user's own `lanyd` started from one of the
 * server's shells is not that server, so every pane scrubs these.
 */
export const LANYD_SERVER_LAUNCH_ENV_KEYS = [
  // Not client-managed.
  LANYD_MANAGED_ACTIVATION_ROOT_ENV,
  // Keeps the default idle window.
  LANYD_IDLE_TIMEOUT_ENV,
  // Not a WSL host: no migration capabilities, no /mnt/c refusal, no account-push wait.
  LANYD_WSL_HOST_ENV,
  LANYD_WSL_DISTRO_GUID_ENV,
  // A user's own lanyd must look up its own installed app.
  LANY_SERVE_APPIMAGE_ENV
] as const
