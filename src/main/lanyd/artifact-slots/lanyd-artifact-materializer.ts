import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { chmod, copyFile, mkdir, readFile, rename, rm, utimes, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { waitForPromiseWithSignal } from '../../../shared/concurrency/abort-signal-reason'
import {
  LANYD_MOBILE_WEB_DIR,
  LANYD_MOBILE_WEB_MANIFEST,
  LANYD_NODE_RUNTIME_MARKER_FILENAME,
  LANYD_SERVER_TARGET_FILENAME,
  LANYD_TEMPLATE_MANIFEST_FILENAME,
  LANYD_TEMPLATE_TARGETS_DIR,
  LANYD_VERSION_FILENAME,
  compareCodeUnits,
  isLanydMobileWebAssetPath
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import {
  pinnedNodeRuntimeAsset,
  type NodeRuntimeTarget
} from '../../../shared/node-runtime/node-runtime-pin'
import { findLanydCachePath } from '../../node-runtime/lanyd-cache-path'
import type { PinnedRuntimeMaterializeOptions } from '../../node-runtime/pinned-runtime-materializer'
import {
  readLanydArtifactVerificationRecord,
  type LanydArtifactVerificationRecord
} from './lanyd-artifact-verification-record'
import { lanydArtifactSlotName } from './lanyd-artifact-slot-name'
import {
  recordedSlotFromSignatures,
  rememberVerification,
  sameHashes,
  slotMatchesRecord,
  verifiedArtifactIdentity,
  verifyCompleteArtifact
} from './lanyd-artifact-source-verification'
import {
  resolveExpectedTemplateSha256,
  resolveTemplateArtifactSources
} from './lanyd-template-sources'
import {
  isStandaloneBunTemplateManifest,
  LanydTemplateManifestSchema,
  resolveManifestTarget,
  type LanydTemplateManifest
} from './lanyd-template-manifest'
import { LanydArtifactsUnavailableError } from '../diagnostics/lanyd-host-unavailable'

type MaterializeOptions = PinnedRuntimeMaterializeOptions & {
  templateDir?: string
  cacheRoot?: string
  /** WSL wake only: trust recorded stat signatures instead of rehashing bytes. */
  trustVerificationRecord?: boolean
}

const materializations = new Map<string, Promise<string>>()
// Retain handed-out slots: concurrent deployments may still be reading them.
const materializedVersions = new Set<string>()
// Callers that trust no record on disk (SSH, local serve) remember what this process hashed.
const processVerificationRecords = new Map<string, LanydArtifactVerificationRecord>()

export function materializedLanydArtifactVersions(): ReadonlySet<string> {
  return materializedVersions
}

/** Reference the runtime separately from the verified slot. */
export async function materializeLanydArtifact(
  target: NodeRuntimeTarget,
  options: MaterializeOptions = {}
): Promise<string> {
  options.signal?.throwIfAborted()
  const templateDir = options.templateDir ?? resolveLanydTemplateDir()
  const cacheRoot =
    options.cacheRoot ?? join(getAppEnvironment().getPath('userData'), 'lanyd-artifacts')
  const trustVerificationRecord = options.trustVerificationRecord === true
  // SSH/local callers must not join fills that trust verification records.
  const key = `${templateDir}\0${cacheRoot}\0${target}\0${trustVerificationRecord}`
  const existing = materializations.get(key)
  if (existing) {
    return waitForPromiseWithSignal(existing, options.signal)
  }
  // Cancellation detaches one caller; the bounded cache fill still serves other deployments.
  const pending = assembleLanydArtifact({
    templateDir,
    cacheRoot,
    target,
    trustVerificationRecord
  }).finally(() => materializations.delete(key))
  materializations.set(key, pending)
  return waitForPromiseWithSignal(pending, options.signal)
}

export async function assembleLanydArtifact(args: {
  templateDir: string
  cacheRoot: string
  target: NodeRuntimeTarget
  manifest?: LanydTemplateManifest
  now?: () => number
  /** Disabled for SSH/local serve: no record on disk, only what this process already hashed. */
  trustVerificationRecord?: boolean
}): Promise<string> {
  const trust = args.trustVerificationRecord === true
  const manifest = args.manifest ?? (await readTemplateManifest(args.templateDir))
  const mobileWebAssets = templateMobileWebAssets(manifest)
  const sources = resolveTemplateArtifactSources(
    args.templateDir,
    args.target,
    manifest,
    mobileWebAssets
  )
  const expected = resolveExpectedTemplateSha256(args.target, manifest, mobileWebAssets)
  const targetRoot = join(args.cacheRoot, args.target)
  const nowMs = (args.now ?? Date.now)()
  const record = trust
    ? await readLanydArtifactVerificationRecord(targetRoot)
    : (processVerificationRecords.get(targetRoot) ?? null)
  const identity = await verifiedArtifactIdentity(sources, expected, record, nowMs)
  const remember = (slot: Parameters<typeof rememberVerification>[3]): Promise<void> =>
    trust
      ? rememberVerification(targetRoot, record, identity, slot)
      : rememberVerification(targetRoot, record, identity, slot, async (root, next) => {
          processVerificationRecords.set(root, next)
        })
  await verifyTemplateMarkers(args.templateDir, args.target, manifest)
  const { fullVersion, sourceHashes } = identity
  const recordedSlot =
    record && record.contentDigest === identity.contentDigest && sameHashes(record, sourceHashes)
      ? record.slot
      : null
  let verifiedSlot: LanydArtifactVerificationRecord['slot'] = null
  const cached = await findLanydCachePath(
    (attempt) => join(targetRoot, lanydArtifactSlotName(fullVersion, attempt)),
    async (path) => {
      if (await slotMatchesRecord(path, fullVersion, sources, recordedSlot, nowMs)) {
        verifiedSlot = recordedSlot
        return true
      }
      const signatures = await verifyCompleteArtifact(
        path,
        fullVersion,
        sources,
        sourceHashes,
        nowMs
      )
      if (!signatures) {
        return false
      }
      verifiedSlot = recordedSlotFromSignatures(path, sources, signatures)
      return true
    }
  )
  const targetDir = cached.path
  materializedVersions.add(fullVersion)
  if (cached.verified) {
    const now = new Date()
    await utimes(targetDir, now, now).catch(() => undefined)
    await remember(verifiedSlot)
    return targetDir
  }
  await mkdir(targetRoot, { recursive: true })
  const stagingDir = join(targetRoot, `.staging-${process.pid}-${randomUUID()}`)
  try {
    for (const source of sources) {
      const destination = join(stagingDir, source.filename)
      await mkdir(dirname(destination), { recursive: true })
      await copyFile(source.path, destination)
      if (source.executable && !args.target.startsWith('win32-')) {
        await chmod(destination, 0o755)
      }
    }
    await writeFile(join(stagingDir, LANYD_VERSION_FILENAME), `${fullVersion}\n`, { mode: 0o600 })
    if (!(await verifyCompleteArtifact(stagingDir, fullVersion, sources, sourceHashes, nowMs))) {
      throw new Error('Lanyd artifact sources changed while copying')
    }
    try {
      await rename(stagingDir, targetDir)
    } catch (error) {
      if (!(await verifyCompleteArtifact(targetDir, fullVersion, sources, sourceHashes, nowMs))) {
        throw new Error(`Lanyd artifact cache entry is unavailable or corrupted: ${targetDir}`, {
          cause: error
        })
      }
    }
    // Fresh copies are unsettled, so the next launch must hash again.
    await remember(null)
    return targetDir
  } finally {
    await rm(stagingDir, { recursive: true, force: true })
  }
}

/** Read asset names from the verified template manifest without extra WSL-wake file reads. */
function templateMobileWebAssets(manifest: LanydTemplateManifest): string[] {
  const prefix = `${LANYD_MOBILE_WEB_DIR}/`
  const assets = Object.keys(manifest.commonSha256).filter(
    (filename) => filename.startsWith(prefix) && filename !== LANYD_MOBILE_WEB_MANIFEST
  )
  // Asset names become slot copy destinations; reject paths that escape.
  const unsafe = assets.find(
    (filename) => !isLanydMobileWebAssetPath(filename.slice(prefix.length))
  )
  if (unsafe) {
    throw new Error(`Packaged lanyd template names an unsafe page asset: ${unsafe}`)
  }
  return assets.sort(compareCodeUnits)
}

async function readTemplateManifest(templateDir: string): Promise<LanydTemplateManifest> {
  return LanydTemplateManifestSchema.parse(
    JSON.parse(await readFile(join(templateDir, LANYD_TEMPLATE_MANIFEST_FILENAME), 'utf8'))
  )
}

async function verifyTemplateMarkers(
  templateDir: string,
  target: NodeRuntimeTarget,
  manifest: LanydTemplateManifest
): Promise<void> {
  const resolvedTarget = resolveManifestTarget(manifest, target)
  const targetDir = join(templateDir, LANYD_TEMPLATE_TARGETS_DIR, resolvedTarget)
  if (
    (await readFile(join(targetDir, LANYD_SERVER_TARGET_FILENAME), 'utf8')).trim() !==
    resolvedTarget
  ) {
    throw new Error(`Packaged lanyd template target identity does not match ${resolvedTarget}`)
  }
  if (isStandaloneBunTemplateManifest(manifest)) {
    return
  }
  // Match this client’s runtime pin: it is the runtime the client will upload.
  const runtimeReference = await readFile(
    join(targetDir, LANYD_NODE_RUNTIME_MARKER_FILENAME),
    'utf8'
  )
  if (runtimeReference.trim() !== pinnedNodeRuntimeAsset(target).executableSha256) {
    throw new Error(`Packaged lanyd template ${target} does not reference the pinned Node`)
  }
}

export function getLanydTemplateCandidates(): string[] {
  const candidates: string[] = []
  if (process.env.LANY_LANYD_TEMPLATE_PATH) {
    candidates.push(process.env.LANY_LANYD_TEMPLATE_PATH)
  }
  if (process.resourcesPath) {
    candidates.push(join(process.resourcesPath, 'lanyd-template'))
  }
  const appPath = getAppEnvironment().getAppPath()
  candidates.push(
    join(appPath, 'out', 'lanyd-template'),
    join(appPath, 'resources', 'lanyd-template')
  )
  return [...new Set(candidates)]
}

export function hasLanydTemplate(): boolean {
  return getLanydTemplateCandidates().some((candidate) => existsSync(candidate))
}

function resolveLanydTemplateDir(): string {
  const found = getLanydTemplateCandidates().find((candidate) => existsSync(candidate))
  if (!found) {
    throw new LanydArtifactsUnavailableError('The packaged lanyd deployment template is missing')
  }
  return found
}

export function resetLanydArtifactMaterializationsForTests(): void {
  materializations.clear()
  processVerificationRecords.clear()
}
