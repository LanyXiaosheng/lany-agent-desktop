import { join } from 'node:path'
import { hashLanydLauncher } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-build-identity'
import { LANYD_LAUNCHER_FILENAME } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'

export function computeLocalLanydBuildHash(localLanydDir: string): string {
  return hashLanydLauncher(join(localLanydDir, LANYD_LAUNCHER_FILENAME))
}
