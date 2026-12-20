import type { Stats } from 'node:fs'
import { stat } from 'node:fs/promises'
import { readNodeFileWithinLimit } from '../../shared/file-content/node-bounded-file-reader'
import { resolveHookCommandSourcePolicy } from '../../shared/workspace-setup/hooks/hook-command-source-policy'
import type { WorkspaceHookOwner } from '../../shared/workspace-setup/hooks/workspace-hook-owner'
import { parseLanyYaml } from '../../shared/workspace-setup/lany-yaml'
import { MAX_LANY_YAML_BYTES } from '../../shared/workspace-setup/lany-yaml-file-limit'
import type { LanyHooks } from '../../shared/workspace-setup/lany-yaml-hook-types'
import { getEffectiveHooksFromConfig } from './effective-hook-config'
import { lanyYamlPath } from './lany-yaml-path'

const MAX_CACHED_LANY_YAML_ENTRIES = 128

const cachedLanyYamlHooks = new Map<string, { fingerprint: string; hooks: LanyHooks | null }>()
const inFlightLanyYamlLoads = new Map<string, Promise<LanyHooks | null>>()

const statFingerprint = (s: Stats): string => `${s.mtimeMs}:${s.ctimeMs}:${s.size}:${s.ino}`

function rememberLanyYamlHooks(path: string, fingerprint: string, hooks: LanyHooks | null): void {
  cachedLanyYamlHooks.delete(path)
  cachedLanyYamlHooks.set(path, { fingerprint, hooks })
  if (cachedLanyYamlHooks.size > MAX_CACHED_LANY_YAML_ENTRIES) {
    const oldest = cachedLanyYamlHooks.keys().next().value
    if (oldest !== undefined) {
      cachedLanyYamlHooks.delete(oldest)
    }
  }
}

export async function loadHooksAsync(repoPath: string): Promise<LanyHooks | null> {
  const yamlPath = lanyYamlPath(repoPath)
  let fileStats: Stats
  try {
    fileStats = await stat(yamlPath)
  } catch {
    cachedLanyYamlHooks.delete(yamlPath)
    return null
  }
  if (!fileStats.isFile() || fileStats.size > MAX_LANY_YAML_BYTES) {
    cachedLanyYamlHooks.delete(yamlPath)
    return null
  }
  const fingerprint = statFingerprint(fileStats)
  const cached = cachedLanyYamlHooks.get(yamlPath)
  if (cached?.fingerprint === fingerprint) {
    rememberLanyYamlHooks(yamlPath, cached.fingerprint, cached.hooks)
    return cached.hooks
  }
  // Key pending loads by path + stat fingerprint so edits during an in-flight read never serve stale hooks.
  const loadKey = `${yamlPath}\0${fingerprint}`
  const pending = inFlightLanyYamlLoads.get(loadKey)
  if (pending) {
    return pending
  }
  const load = readNodeFileWithinLimit(yamlPath, MAX_LANY_YAML_BYTES, { regularFileOnly: true })
    .then(({ buffer, stats: readStats }) => {
      const hooks = parseLanyYaml(buffer.toString('utf-8'))
      rememberLanyYamlHooks(yamlPath, statFingerprint(readStats), hooks)
      return hooks
    })
    .catch(() => {
      cachedLanyYamlHooks.delete(yamlPath)
      return null
    })
    .finally(() => {
      if (inFlightLanyYamlLoads.get(loadKey) === load) {
        inFlightLanyYamlLoads.delete(loadKey)
      }
    })
  inFlightLanyYamlLoads.set(loadKey, load)
  return load
}

export async function hasEffectiveArchiveScriptAsync(
  repo: WorkspaceHookOwner,
  worktreePath?: string,
  options: { canReadFilesystem?: () => Promise<boolean> } = {}
): Promise<boolean> {
  const localArchive = repo.hookSettings?.scripts.archive?.trim()
  const policy = resolveHookCommandSourcePolicy(repo.hookSettings?.commandSourcePolicy, {
    hasLocalScript: Boolean(localArchive)
  })
  if (policy === 'local-only') {
    return Boolean(localArchive)
  }
  if (policy === 'run-both' && localArchive) {
    return true
  }
  if (options.canReadFilesystem && !(await options.canReadFilesystem())) {
    return false
  }
  const yamlHooks = await loadHooksAsync(worktreePath ?? repo.path)
  return Boolean(getEffectiveHooksFromConfig(repo, yamlHooks)?.scripts.archive)
}
