import type {
  PersistedTrustedLanyHookRepo,
  PersistedTrustedLanyHooks
} from '../lany-yaml-hook-types'

export type LanyHookTrustKind = Exclude<keyof PersistedTrustedLanyHookRepo, 'all'>

const LANY_HOOK_TRUST_KINDS = [
  'setup',
  'initialize',
  'refresh',
  'commands',
  'archive',
  'issueCommand',
  'vmRecipe'
] as const satisfies readonly LanyHookTrustKind[]

export function isLanyHookRepoIdOnSeveralHosts(
  repos: readonly { id: string }[],
  repoId: string
): boolean {
  return repos.filter((repo) => repo.id === repoId).length > 1
}

export function canUseRepoWideTrust(
  trust: PersistedTrustedLanyHooks,
  repos: readonly { id: string }[],
  repoId: string
): boolean {
  // Why: with the id on two hosts, trusting one row's script could run the other's unseen.
  return Boolean(trust[repoId]?.all) && !isLanyHookRepoIdOnSeveralHosts(repos, repoId)
}

/**
 * Repo-wide trust; on a single host, an approval of any hook kind also trusts the repo.
 * A folder's archive runs in the folder every workspace shares, so only Always trust covers it.
 */
export function isLanyHookRepoTrusted(
  trust: PersistedTrustedLanyHooks,
  repos: readonly { id: string }[],
  repoId: string,
  { sharedFolderArchive = false }: { sharedFolderArchive?: boolean } = {}
): boolean {
  if (canUseRepoWideTrust(trust, repos, repoId)) {
    return true
  }
  return (
    !sharedFolderArchive &&
    !isLanyHookRepoIdOnSeveralHosts(repos, repoId) &&
    LANY_HOOK_TRUST_KINDS.some(
      (kind) => approvedLanyHookContentHashes(trust, repoId, kind).length > 0
    )
  )
}

// Bounded, so a long-lived repo can't accumulate every script it ever had; large enough that
// switching between branches with different setup scripts rarely re-prompts.
export const MAX_APPROVED_LANY_HOOK_HASHES = 20

/** Every content hash approved for this script, newest first. */
export function approvedLanyHookContentHashes(
  trust: PersistedTrustedLanyHooks,
  repoId: string,
  kind: LanyHookTrustKind
): string[] {
  const entry: unknown = trust[repoId]?.[kind]
  if (!entry || typeof entry !== 'object') {
    return []
  }
  const latest = 'contentHash' in entry ? entry.contentHash : undefined
  const previous = 'previousContentHashes' in entry ? entry.previousContentHashes : undefined
  const hashes = [latest, ...(Array.isArray(previous) ? previous : [])].filter(
    (hash): hash is string => typeof hash === 'string' && hash.length > 0 && hash.length <= 128
  )
  return [...new Set(hashes)].slice(0, MAX_APPROVED_LANY_HOOK_HASHES)
}

export function isLanyHookContentApproved(
  trust: PersistedTrustedLanyHooks,
  repoId: string,
  kind: LanyHookTrustKind,
  contentHash: string
): boolean {
  return approvedLanyHookContentHashes(trust, repoId, kind).includes(contentHash)
}

/** Returns `trust` itself when the approval is already the latest one recorded. */
export function withLanyHookScriptConfirmed(
  trust: PersistedTrustedLanyHooks,
  repoId: string,
  kind: LanyHookTrustKind,
  contentHash: string,
  approvedAt: number = Date.now()
): PersistedTrustedLanyHooks {
  const existing = trust[repoId]
  if (existing?.[kind]?.contentHash === contentHash) {
    return trust
  }
  const previousContentHashes = approvedLanyHookContentHashes(trust, repoId, kind)
    .filter((hash) => hash !== contentHash)
    .slice(0, MAX_APPROVED_LANY_HOOK_HASHES - 1)
  return {
    ...trust,
    [repoId]: {
      ...existing,
      [kind]: {
        contentHash,
        approvedAt,
        ...(previousContentHashes.length > 0 ? { previousContentHashes } : {})
      }
    }
  }
}

/** Returns `trust` itself when the repo is already always-trusted. */
export function withLanyHookRepoAlwaysTrusted(
  trust: PersistedTrustedLanyHooks,
  repoId: string,
  approvedAt: number = Date.now()
): PersistedTrustedLanyHooks {
  const existing = trust[repoId]
  if (existing?.all) {
    return trust
  }
  return { ...trust, [repoId]: { ...existing, all: { approvedAt } } }
}
