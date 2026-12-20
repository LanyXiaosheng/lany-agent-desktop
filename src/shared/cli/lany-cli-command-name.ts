import { getAppEnvironment, hasAppEnvironment } from '../app-lifecycle/app-environment'

export function getOrcaCliCommandNameForPlatform(platform: NodeJS.Platform): string {
  if (platform === 'linux') {
    return 'lany-ide'
  }
  if (platform === 'win32') {
    return 'lany.cmd'
  }
  return 'lany'
}

/** The GNOME-conflict `lany-ide` rename is desktop-only: SSH relays and headless Lany Agent servers put plain `orca` on PATH. */
export function skipsLinuxOrcaCliRename(isRemote: boolean | undefined): boolean {
  if (isRemote) {
    return true
  }
  // Only a headless server publishes its own launcher; Windows ones (WSL launches) keep the rename.
  const launcher = hasAppEnvironment() ? getAppEnvironment().getCliLauncherPath?.() : null
  return launcher?.endsWith('/lany') ?? false
}
