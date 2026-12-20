import { join } from 'node:path'
import { windowsFsPath } from '../wsl/filesystem/wsl-unc-drive-fs-path'

export function lanyYamlPath(repoPath: string): string {
  return windowsFsPath(join(repoPath, 'lany.yaml'))
}
