// In-place WSL moves require the desktop-launched lanyd in the source distro to own the unchanged paths.
import type { LanydMigrationManifestSource } from '../../../shared/lanyd-migration/lanyd-migration-manifest'
import { isLanydMigrationLocalWslSource } from '../../../shared/lanyd-migration/lanyd-migration-source-kind'
import { isWslHostLanydProcess } from '../../wsl/filesystem/wsl-guest-windows-drive-path'
import { LANYD_WSL_DISTRO_GUID_ENV } from '../../../shared/remote-runtime/serve-supervisor/lanyd-server-launch-env'

export const LANYD_MIGRATION_SOURCE_NOT_THIS_HOST = 'lanyd_migration_source_not_this_host'

export function servesLocalWslMigrationSource(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): boolean {
  return isWslHostLanydProcess(env, platform)
}

// E2E hosts stand in for a WSL host's lanyd; a real one is identified by isWslHostLanydProcess.
export const LANY_E2E_WSL_MOVE_DESTINATION_ENV = 'LANY_E2E_WSL_MOVE_DESTINATION'

/**
 * Whether this host is a WSL move's destination: it installs moved panes' terminal history and
 * serves their stored scrollback. Every other host keeps that wire surface off.
 */
export function servesWslMovedPaneHistory(env: NodeJS.ProcessEnv = process.env): boolean {
  return isWslHostLanydProcess(env) || env[LANY_E2E_WSL_MOVE_DESTINATION_ENV] === '1'
}

export function assertLanydMigrationSourceServedHere(
  source: LanydMigrationManifestSource,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): void {
  if (!isLanydMigrationLocalWslSource(source)) {
    return
  }
  // WSL distro names and their UNC forms are case-insensitive.
  const distro = env.WSL_DISTRO_NAME?.trim().toLowerCase()
  if (!servesLocalWslMigrationSource(env, platform) || distro !== source.distro.toLowerCase()) {
    throw new Error(LANYD_MIGRATION_SOURCE_NOT_THIS_HOST)
  }
  // Re-registering a distro reuses its name, not its files; require its registry ID when supplied.
  const guid = env[LANYD_WSL_DISTRO_GUID_ENV]?.trim().toLowerCase()
  if (source.distroGuid !== undefined && guid !== source.distroGuid.toLowerCase()) {
    throw new Error(LANYD_MIGRATION_SOURCE_NOT_THIS_HOST)
  }
}
