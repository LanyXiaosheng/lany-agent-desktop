/** Subtract earlier migrations' currently retained rows/state; export only additions. Never merge overlapping old source copies over server-owned state. */
import type {
  LanydDeltaMovePreview,
  LanydDeltaMoveRow
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import type {
  LanydMigrationCatalogPayload,
  LanydMigrationManifest
} from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import {
  isRetainedLanydMigrationSourceCutover,
  type LanydMigrationSourceCutover
} from '../../../../shared/lanyd-migration/lanyd-migration-source-cutover'

import type { SshTarget } from '../../../../shared/remote-runtime/ssh/ssh-types'
import type { Store } from '../../../persistence/loading-store/store'
import { collectLanydMigrationSourceCatalog } from '../../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-source-catalog'
import { listLanydMigrationCutoverChainForTarget } from '../../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'
import {
  createLanydMigrationManifest,
  lanydMigrationCatalogIds,
  type LanydMigrationCatalogIds
} from '../../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-migration-manifest-export'
import type { LanydMigrationSnapshotSource } from '../transfers/lanyd-migration-snapshot-coordinator'
import { collectUntransferredDependentBlockers } from '../../../ssh/targets/ssh-target-lanyd-dependents'
import type { LanydMigrationPreflightStore } from '../../../ssh/targets/ssh-target-lanyd-preflight'

export type LanydDeltaSourceStore = LanydMigrationPreflightStore & LanydMigrationSnapshotSource

export function unfinishedLanydDelta(
  chain: readonly LanydMigrationSourceCutover[]
): LanydMigrationSourceCutover | null {
  const head = chain.at(-1)
  return head?.supersedesMigrationId &&
    head.phase !== 'source-retired' &&
    !isRetainedLanydMigrationSourceCutover(head)
    ? head
    : null
}

export function committedLanydMigrationChain(
  chain: readonly LanydMigrationSourceCutover[]
): LanydMigrationSourceCutover[] {
  return (unfinishedLanydDelta(chain) ? chain.slice(0, -1) : chain).filter(
    (cutover) => cutover.phase === 'destination-committed' || cutover.phase === 'source-retired'
  )
}

export function lanydDeltaSourceStore(
  store: Store,
  target: SshTarget,
  moved: readonly LanydMigrationSourceCutover[],
  /** Older interrupted deltas may still include server-owned groups. */
  journaled?: LanydMigrationManifest
): LanydDeltaSourceStore {
  const ids = lanydMigrationCatalogIds(moved.map((cutover) => cutover.manifest.payload))
  // Never move projects/groups already owned through earlier links.
  const linked = moved.flatMap((cutover) => cutover.linkedRepositoryIds ?? [])
  const linkedGroups = moved.flatMap((cutover) => cutover.linkedProjectGroupIds ?? [])
  const linkedFolders = moved.flatMap((cutover) => cutover.linkedFolderWorkspaceIds ?? [])
  // New rows reference server-owned groups; exporting retained copies could overwrite newer server edits.
  const serverGroups = new Set([...ids.projectGroupIds, ...linkedGroups])
  const exported = new Set(journaled?.payload.projectGroups.map((group) => group.id))
  return lanydSourceStoreWithout(
    store,
    target,
    {
      ...ids,
      repositoryIds: new Set([...ids.repositoryIds, ...linked]),
      folderWorkspaceIds: new Set([...ids.folderWorkspaceIds, ...linkedFolders]),
      projectGroupIds: serverGroups
    },
    moved.at(-1)?.destinationEnvironmentId,
    new Set([...serverGroups].filter((id) => !exported.has(id)))
  )
}

export function lanydSourceStoreWithout(
  store: Store,
  target: SshTarget,
  owned: LanydMigrationCatalogIds,
  destinationEnvironmentId: string | undefined,
  /** Groups the server's record wins for: never exported, even while a moving row sits in one. */
  serverGroupIds: ReadonlySet<string> = new Set()
): LanydDeltaSourceStore {
  const ownedNow = createLanydMigrationManifest(store, target, {
    destinationEnvironmentId,
    onlyCatalog: owned
  })
  const view = store.createLanydMigrationDeltaView(ownedNow)
  return {
    ...view,
    serverOwnedProjectGroupIds: serverGroupIds,
    getSshTarget: (id) => store.getSshTarget(id),
    getSshRemotePtyLeases: (id) => store.getSshRemotePtyLeases(id),
    readLanydMigrationSourceSnapshotChunk: (...args) =>
      store.readLanydMigrationSourceSnapshotChunk(...args)
  }
}

export type LanydDeltaMovePlan = LanydDeltaMovePreview & {
  manifest: LanydMigrationManifest
  moved: LanydMigrationSourceCutover[]
  head: LanydMigrationSourceCutover
  resumes: LanydMigrationSourceCutover | null
  source: LanydDeltaSourceStore
}

export function planLanydDeltaMove(
  userDataPath: string,
  store: Store,
  target: SshTarget,
  options: { migrationId?: string; now?: () => Date } = {}
): LanydDeltaMovePlan {
  const environmentId = target.lanydFence?.environmentId
  if (!environmentId || !target.lanydFence?.sourceChangedAt) {
    throw new Error('lanyd_delta_not_changed')
  }
  const chain = listLanydMigrationCutoverChainForTarget(userDataPath, target.id)
  const resumes = unfinishedLanydDelta(chain)
  const moved = committedLanydMigrationChain(chain)
  const head = chain.at(resumes ? -2 : -1)
  if (
    !head ||
    !isRetainedLanydMigrationSourceCutover(head) ||
    moved.at(-1)?.migrationId !== head.migrationId
  ) {
    throw new Error('lanyd_delta_no_retained_migration')
  }
  const source = lanydDeltaSourceStore(store, target, moved, resumes?.manifest)
  const manifest =
    resumes?.manifest ??
    createLanydMigrationManifest(source, target, {
      migrationId: options.migrationId,
      now: options.now,
      destinationEnvironmentId: environmentId
    })
  const current = collectLanydMigrationSourceCatalog(store, target)
  return {
    sshTargetId: target.id,
    environmentId,
    added: catalogRows(manifest.payload),
    notReflected: notReflected(
      current,
      moved.map((cutover) => cutover.manifest.payload)
    ),
    blockers: collectUntransferredDependentBlockers(source, manifest),
    manifest,
    moved,
    head,
    resumes,
    source
  }
}

function catalogRows(catalog: LanydMigrationCatalogPayload): LanydDeltaMoveRow[] {
  return [
    ...catalog.repositories.map((row) => ({
      kind: 'repository' as const,
      id: row.id,
      label: row.displayName
    })),
    ...catalog.folderWorkspaces.map((row) => ({
      kind: 'folder-workspace' as const,
      id: row.id,
      label: row.name
    })),
    ...catalog.projectGroups.map((row) => ({
      kind: 'project-group' as const,
      id: row.id,
      label: row.name
    }))
  ]
}

/** Rows earlier migrations moved that an older build has since changed or removed. */
function notReflected(
  current: LanydMigrationCatalogPayload,
  movedPayloads: readonly LanydMigrationCatalogPayload[]
): LanydDeltaMovePreview['notReflected'] {
  const latestMoved = new Map<string, { row: LanydDeltaMoveRow; identity: string }>()
  for (const payload of movedPayloads) {
    for (const row of catalogRows(payload)) {
      latestMoved.set(`${row.kind}:${row.id}`, { row, identity: identityOf(payload, row) })
    }
  }
  const currentByKey = new Map(
    catalogRows(current).map((row) => [`${row.kind}:${row.id}`, identityOf(current, row)])
  )
  const edited: LanydDeltaMoveRow[] = []
  const removed: LanydDeltaMoveRow[] = []
  for (const [key, moved] of latestMoved) {
    const identity = currentByKey.get(key)
    if (identity === undefined) {
      removed.push(moved.row)
    } else if (identity !== moved.identity) {
      edited.push(moved.row)
    }
  }
  return { edited, removed }
}

function identityOf(catalog: LanydMigrationCatalogPayload, row: LanydDeltaMoveRow): string {
  switch (row.kind) {
    case 'repository': {
      const repo = catalog.repositories.find((entry) => entry.id === row.id)
      return `${repo?.path}\0${repo?.displayName}`
    }
    case 'folder-workspace': {
      const folder = catalog.folderWorkspaces.find((entry) => entry.id === row.id)
      return `${folder?.folderPath}\0${folder?.name}`
    }
    case 'project-group':
      return catalog.projectGroups.find((entry) => entry.id === row.id)?.name ?? ''
  }
}
