/**
 * Lets a WSL distro stop once its lanyd idle-stops with nothing left to keep (R40). The desktop's
 * holder keeps the distro up; it reads this request and ends after lanyd's pid exits.
 */
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { LANYD_WSL_HOLDER_RELEASE_FILENAME } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-idle-exit'
import { writeSecureFile } from '../../../shared/secure-storage/secure-file'
import { LANYD_WSL_HOST_ENV } from '../../../shared/remote-runtime/serve-supervisor/lanyd-server-launch-env'
import type { LanydDaemonRetirement } from '../daemon/lanyd-daemon-retirement'

export function lanydWslHolderReleasePath(userDataPath: string): string {
  return join(userDataPath, LANYD_WSL_HOLDER_RELEASE_FILENAME)
}

/**
 * Only a WSL-host launch has a holder, and only a daemon that proved itself empty and left shows
 * no terminal would die with the distro. Why the launch marker: a setsid'd lanyd may lack WSL_DISTRO_NAME.
 */
export function idleStopMayReleaseWslHolder(
  env: NodeJS.ProcessEnv,
  daemon: LanydDaemonRetirement
): boolean {
  return env[LANYD_WSL_HOST_ENV] === '1' && daemon.retirement === 'retired'
}

export function requestLanydWslHolderRelease(userDataPath: string, pid = process.pid): void {
  writeSecureFile(lanydWslHolderReleasePath(userDataPath), `${pid}\n`)
}

/**
 * A starting lanyd may be given work, so any earlier request no longer stands. WSL-host launches
 * only; never throws, so a locked or unwritable data root cannot fail a start or a stop.
 */
export function withdrawLanydWslHolderRelease(
  userDataPath: string,
  env: NodeJS.ProcessEnv = process.env
): void {
  if (env[LANYD_WSL_HOST_ENV] !== '1') {
    return
  }
  try {
    rmSync(lanydWslHolderReleasePath(userDataPath), { force: true })
  } catch (error) {
    console.error('[lanyd] could not withdraw the WSL holder release request:', error)
  }
}
