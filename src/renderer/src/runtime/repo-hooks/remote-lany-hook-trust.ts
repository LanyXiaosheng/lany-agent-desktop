import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { waitForPromiseWithSignal } from '../../../../shared/concurrency/abort-signal-reason'
import {
  getRepoExecutionHostId,
  parseExecutionHostId,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { hasRuntimeRpcErrorCode } from '../../../../shared/remote-runtime/rpc/runtime-rpc-error-code'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { UiMutateLanyHookTrustParams } from '../../../../shared/rpc-contract/client-ui/client-ui-hook-trust-params'
import {
  withLanyHookRepoAlwaysTrusted,
  withLanyHookScriptConfirmed
} from '../../../../shared/workspace-setup/hooks/lany-hook-trust-entries'
import type { PersistedTrustedLanyHooks } from '../../../../shared/workspace-setup/lany-yaml-hook-types'
import { sanitizeTrustedLanyHooks } from '@/store/slices/ui/ui-slice-hydration-sanitizers'
import { callRuntimeRpc } from '../rpc/calls/runtime-rpc-call'
import { ipcOrRuntimeTargetForHostId } from '../rpc/targets/runtime-client-target'

const pairedTrustSyncChains = new Map<string, Promise<void>>()
const pairedTrustListeners = new Map<string, Set<(trust: PersistedTrustedLanyHooks) => void>>()
const pairedTrustRevisionByEnv = new Map<string, number>()
const pairedTrustLatestByEnv = new Map<string, PersistedTrustedLanyHooks>()

export function isPairedRuntimeHostId(hostId: ExecutionHostId | null | undefined): boolean {
  return parseExecutionHostId(hostId)?.kind === 'runtime'
}

/** Narrow desktop's multi-host repo list to the paired server's own repos, matching `runtime.listRepos()`. */
export function reposForPairedHookTrustHost(
  repos: readonly Repo[],
  hostId: ExecutionHostId | null | undefined
): readonly Repo[] {
  return isPairedRuntimeHostId(hostId)
    ? repos.filter((repo) => getRepoExecutionHostId(repo) === hostId)
    : repos
}

export function applyLanyHookTrustMutation(
  current: PersistedTrustedLanyHooks,
  mutation: UiMutateLanyHookTrustParams
): PersistedTrustedLanyHooks {
  if (mutation.action === 'confirm') {
    return withLanyHookScriptConfirmed(
      current,
      mutation.repoId,
      mutation.kind,
      mutation.contentHash
    )
  }
  if (mutation.action === 'alwaysTrust') {
    return withLanyHookRepoAlwaysTrusted(current, mutation.repoId)
  }
  if (!(mutation.repoId in current)) {
    return current
  }
  const next = { ...current }
  delete next[mutation.repoId]
  return next
}

function notifyPairedTrustListeners(environmentId: string, trust: PersistedTrustedLanyHooks): void {
  const listeners = pairedTrustListeners.get(environmentId)
  if (!listeners) {
    return
  }
  for (const listener of listeners) {
    listener(trust)
  }
}

function recordWrittenPairedTrust(
  environmentId: string,
  trust: PersistedTrustedLanyHooks
): PersistedTrustedLanyHooks {
  pairedTrustRevisionByEnv.set(
    environmentId,
    (pairedTrustRevisionByEnv.get(environmentId) ?? 0) + 1
  )
  pairedTrustLatestByEnv.set(environmentId, trust)
  notifyPairedTrustListeners(environmentId, trust)
  return trust
}

export function subscribePairedHostLanyHookTrust(
  hostId: ExecutionHostId | null | undefined,
  listener: (trust: PersistedTrustedLanyHooks) => void
): () => void {
  const target = ipcOrRuntimeTargetForHostId(hostId)
  if (!target || target.kind !== 'environment') {
    return () => {}
  }
  const envId = target.environmentId
  let listeners = pairedTrustListeners.get(envId)
  if (!listeners) {
    listeners = new Set()
    pairedTrustListeners.set(envId, listeners)
  }
  listeners.add(listener)
  return () => {
    const current = pairedTrustListeners.get(envId)
    current?.delete(listener)
    if (current?.size === 0) {
      pairedTrustListeners.delete(envId)
    }
  }
}

export async function readPairedHostLanyHookTrust(
  hostId: ExecutionHostId | null | undefined,
  options: { signal?: AbortSignal; background?: boolean } = {}
): Promise<PersistedTrustedLanyHooks | null> {
  const target = ipcOrRuntimeTargetForHostId(hostId)
  if (!target || target.kind !== 'environment') {
    return null
  }
  const envId = target.environmentId
  const pendingWrite = pairedTrustSyncChains.get(envId)
  if (pendingWrite) {
    await waitForPromiseWithSignal(pendingWrite, options.signal)
  }
  const startRevision = pairedTrustRevisionByEnv.get(envId) ?? 0
  const response = await callRuntimeRpc<{ ui?: { trustedLanyHooks?: unknown } }>(
    target,
    'ui.get',
    undefined,
    {
      timeoutMs: 15_000,
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.background ? { background: true } : {})
    }
  )
  // A write finished while this read was in flight; never clobber subscribers with pre-write data.
  if ((pairedTrustRevisionByEnv.get(envId) ?? 0) !== startRevision) {
    return (
      pairedTrustLatestByEnv.get(envId) ?? sanitizeTrustedLanyHooks(response?.ui?.trustedLanyHooks)
    )
  }
  const trust = sanitizeTrustedLanyHooks(response?.ui?.trustedLanyHooks)
  pairedTrustLatestByEnv.set(envId, trust)
  notifyPairedTrustListeners(envId, trust)
  return trust
}

/** Mutate `trustedLanyHooks` atomically on a paired server, falling back to serialized `ui.get`/`ui.set` on older hosts. */
export function mutatePairedHostLanyHookTrust(
  hostId: ExecutionHostId | null | undefined,
  mutation: UiMutateLanyHookTrustParams
): Promise<PersistedTrustedLanyHooks | null> {
  const target = ipcOrRuntimeTargetForHostId(hostId)
  if (!target || target.kind !== 'environment') {
    return Promise.resolve(null)
  }
  const envId = target.environmentId
  const prior = pairedTrustSyncChains.get(envId) ?? Promise.resolve()
  const next = prior.then(async () => {
    try {
      const saved = await callRuntimeRpc<{ ui?: { trustedLanyHooks?: unknown } }>(
        target,
        'ui.mutateLanyHookTrust',
        mutation,
        { timeoutMs: 15_000 }
      )
      return recordWrittenPairedTrust(envId, sanitizeTrustedLanyHooks(saved?.ui?.trustedLanyHooks))
    } catch (error) {
      if (!hasRuntimeRpcErrorCode(error, 'method_not_found')) {
        throw error
      }
      // Older paired servers lack `ui.mutateLanyHookTrust`; fall back to a serialized read-modify-write.
      const response = await callRuntimeRpc<{ ui?: { trustedLanyHooks?: unknown } }>(
        target,
        'ui.get',
        undefined,
        { timeoutMs: 15_000 }
      )
      const current = sanitizeTrustedLanyHooks(response?.ui?.trustedLanyHooks)
      const updated = applyLanyHookTrustMutation(current, mutation)
      if (updated === current) {
        return recordWrittenPairedTrust(envId, current)
      }
      const saved = await callRuntimeRpc<{ ui?: { trustedLanyHooks?: unknown } }>(
        target,
        'ui.set',
        { trustedLanyHooks: updated },
        { timeoutMs: 15_000 }
      )
      return recordWrittenPairedTrust(
        envId,
        sanitizeTrustedLanyHooks(saved?.ui?.trustedLanyHooks ?? updated)
      )
    }
  })
  const settled = next.then(
    () => undefined,
    () => undefined
  )
  pairedTrustSyncChains.set(envId, settled)
  void settled.finally(() => {
    if (pairedTrustSyncChains.get(envId) === settled) {
      pairedTrustSyncChains.delete(envId)
    }
  })
  return next
}

export function syncPairedHostLanyHookTrustMutation(
  hostId: ExecutionHostId | null | undefined,
  mutation: UiMutateLanyHookTrustParams,
  options: { silent?: boolean } = {}
): void {
  if (!isPairedRuntimeHostId(hostId)) {
    return
  }
  void mutatePairedHostLanyHookTrust(hostId, mutation).catch((error) => {
    console.error('[lany-hook-trust] failed to sync trust to paired host:', error)
    if (options.silent) {
      return
    }
    toast.error(
      translate('worktree.archiveTrust.inspectionFailed', "Couldn't load lany.yaml for approval."),
      {
        description: translate(
          'worktree.archiveTrust.inspectionFailedDescription',
          'Check that the repository host is reachable and lany.yaml is valid, then try again.'
        )
      }
    )
  })
}
