import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  LANYD_MOBILE_WEB_MANIFEST,
  LANYD_VERSION,
  lanydArtifactFilenames
} from '../../../../src/shared/remote-runtime/lanyd-distribution/lanyd-artifacts.ts'
import { lanydStandaloneArtifactFilenames } from '../../../../src/shared/remote-runtime/lanyd-distribution/lanyd-standalone-artifacts.ts'
import { readLanydMobileWebAssetFilenames } from './lanyd-mobile-web-bundle.mjs'

/** The runtime enters through `.runtime-node`'s executableSha256 string, never its bytes (design D2). */
export function computeLanydFullVersion(
  artifactDir,
  { target, agentBrowserFilename, standalone = false }
) {
  const hash = createHash('sha256')
  const filenames = standalone
    ? lanydStandaloneArtifactFilenames(
        target,
        existsSync(join(artifactDir, LANYD_MOBILE_WEB_MANIFEST))
          ? readLanydMobileWebAssetFilenames(artifactDir)
          : null
      )
    : lanydArtifactFilenames(target, readLanydMobileWebAssetFilenames(artifactDir))
  for (const filename of filenames) {
    const artifactPath = join(artifactDir, filename)
    if (!existsSync(artifactPath)) {
      const manifestFile = standalone
        ? 'src/shared/remote-runtime/lanyd-distribution/lanyd-standalone-artifacts.ts'
        : 'src/shared/remote-runtime/lanyd-distribution/lanyd-artifacts.ts'
      throw new Error(
        `lanyd declares ${filename} in ${standalone ? 'STANDALONE_COMMON_FILES' : 'LANYD_ARTIFACTS'} ` +
          `but never emitted it. Add the build step, or drop it from ${manifestFile}.`
      )
    }
    hash.update(readFileSync(artifactPath))
  }
  if (agentBrowserFilename && existsSync(join(artifactDir, agentBrowserFilename))) {
    hash.update(readFileSync(join(artifactDir, agentBrowserFilename)))
  }
  return `${LANYD_VERSION}+${hash.digest('hex').slice(0, 12)}`
}
