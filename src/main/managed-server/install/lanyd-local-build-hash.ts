import { join } from 'node:path'
import { hashOrcadLauncher } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-build-identity'
import { ORCAD_LAUNCHER_FILENAME } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'

export function computeLocalOrcadBuildHash(localOrcadDir: string): string {
  return hashOrcadLauncher(join(localOrcadDir, ORCAD_LAUNCHER_FILENAME))
}
