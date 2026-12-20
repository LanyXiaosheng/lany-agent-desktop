import { dirname, join } from 'node:path'
import {
  LANYD_TEMPLATE_TARGETS_DIR,
  isLanydExecutableArtifact,
  lanydArtifactFilenames,
  lanydTemplateCommonFilenames,
  lanydTemplatePackagedRipgrep,
  lanydTemplateTargetFilenames
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import {
  lanydStandaloneArtifactFilenames,
  lanydStandaloneTemplateCommonFilenames,
  lanydStandaloneTemplateTargetFilenames
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-artifacts'
import type { NodeRuntimeTarget } from '../../../shared/node-runtime/node-runtime-pin'
import type { ArtifactSource, ExpectedSha256 } from './lanyd-artifact-source-verification'
import {
  isStandaloneBunTemplateManifest,
  resolveManifestTarget,
  type LanydTemplateManifest
} from './lanyd-template-manifest'
import { LanydHostUnsupportedError } from '../diagnostics/lanyd-host-unavailable'

export function resolveTemplateArtifactSources(
  templateDir: string,
  target: NodeRuntimeTarget,
  manifest: LanydTemplateManifest,
  mobileWebAssets: readonly string[]
): ArtifactSource[] {
  const resolvedTarget = resolveManifestTarget(manifest, target)
  const targetDir = join(templateDir, LANYD_TEMPLATE_TARGETS_DIR, resolvedTarget)
  const targetManifest = manifest.targets[resolvedTarget]
  if (!targetManifest) {
    if (isStandaloneBunTemplateManifest(manifest) && target === 'linux-x64-glibc217') {
      throw new LanydHostUnsupportedError(
        'This host has Linux glibc below 2.28, which the standalone Lany Agent server does not support (minimum glibc 2.28 required).'
      )
    }
    throw new LanydHostUnsupportedError(`Packaged lanyd template does not support ${target}`)
  }
  const packagedRipgrep = lanydTemplatePackagedRipgrep(
    manifest.schemaVersion,
    resolvedTarget,
    targetManifest.packagedRipgrep
  )
  const standalone = isStandaloneBunTemplateManifest(manifest)
  const shared = manifest.packagedCommonPaths
  const targetFiles = new Set(
    standalone
      ? lanydStandaloneTemplateTargetFilenames(resolvedTarget)
      : lanydTemplateTargetFilenames(resolvedTarget)
  )
  const allFilenames = standalone
    ? lanydStandaloneArtifactFilenames(resolvedTarget, mobileWebAssets)
    : lanydArtifactFilenames(resolvedTarget, mobileWebAssets)
  const required = allFilenames.map((filename) => {
    const rel = shared && Object.hasOwn(shared, filename) ? shared[filename] : undefined
    const root =
      rel || filename === packagedRipgrep
        ? dirname(templateDir)
        : targetFiles.has(filename)
          ? targetDir
          : templateDir
    return {
      filename,
      path: join(root, ...(rel ?? filename).split('/')),
      executable: isLanydExecutableArtifact(filename)
    }
  })
  if (!targetManifest.browserName) {
    return required
  }
  return [
    ...required,
    {
      filename: targetManifest.browserName,
      path: join(
        targetManifest.packagedBrowser ? dirname(templateDir) : targetDir,
        targetManifest.browserName
      ),
      executable: true
    }
  ]
}

export function resolveExpectedTemplateSha256(
  target: NodeRuntimeTarget,
  manifest: LanydTemplateManifest,
  mobileWebAssets: readonly string[]
): Map<string, ExpectedSha256> {
  const resolvedTarget = resolveManifestTarget(manifest, target)
  const targetManifest = manifest.targets[resolvedTarget]
  if (!targetManifest) {
    if (isStandaloneBunTemplateManifest(manifest) && target === 'linux-x64-glibc217') {
      throw new LanydHostUnsupportedError(
        'This host has Linux glibc below 2.28, which the standalone Lany Agent server does not support (minimum glibc 2.28 required).'
      )
    }
    throw new LanydHostUnsupportedError(`Packaged lanyd template does not support ${target}`)
  }
  const standalone = isStandaloneBunTemplateManifest(manifest)
  const expected = new Map<string, ExpectedSha256>()
  const commonFiles = standalone
    ? lanydStandaloneTemplateCommonFilenames(mobileWebAssets)
    : lanydTemplateCommonFilenames(mobileWebAssets)
  for (const filename of commonFiles) {
    const sha256 = manifest.commonSha256[filename]
    if (!sha256) {
      throw new Error(`Packaged lanyd template manifest omits ${filename}`)
    }
    expected.set(filename, { sha256, label: `lanyd template ${filename}` })
  }
  const targetFiles = standalone
    ? lanydStandaloneTemplateTargetFilenames(resolvedTarget)
    : lanydTemplateTargetFilenames(resolvedTarget)
  for (const filename of targetFiles) {
    const sha256 = targetManifest.files[filename]
    if (!sha256) {
      throw new Error(`Packaged lanyd template manifest omits ${target} ${filename}`)
    }
    expected.set(filename, { sha256, label: `${target} ${filename}` })
  }
  if (targetManifest.browserName && targetManifest.browserSha256) {
    if (expected.has(targetManifest.browserName)) {
      throw new Error(`Packaged lanyd template ${target} browser name collides with a slot file`)
    }
    expected.set(targetManifest.browserName, {
      sha256: targetManifest.browserSha256,
      label: `${target} browser`
    })
  }
  return expected
}
