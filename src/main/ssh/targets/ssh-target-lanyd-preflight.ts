/** Read-only export preflight: catalog rows and representable dormant state can migrate; ownership, live leases and untransferred dependencies block. */
import { isLiveSshPtyLease } from '../../../shared/remote-runtime/ssh/ssh-types'
import type { Store } from '../../persistence/loading-store/store'
import type {
  LanydMigrationBlocker,
  LanydMigrationPreflight
} from '../../../shared/lanyd-migration/lanyd-migration-preflight'
import {
  createLanydMigrationManifest,
  type LanydMigrationExportStore
} from '../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-migration-manifest-export'
import {
  collectTargetCatalogBlockers,
  resolveLanydPreflightTarget
} from './ssh-target-lanyd-claims'
import { collectUntransferredDependentBlockers } from './ssh-target-lanyd-dependents'
import {
  preservesLanydMigrationBridgedPanes,
  type LanydMigrationPaneLeasePredicate
} from '../migration-source/lanyd-migration-bridged-panes'

export type LanydMigrationPreflightStore = LanydMigrationExportStore &
  Pick<
    Store,
    'getSshTarget' | 'getSshRemotePtyLeases' | 'inspectLanydMigrationUntransferredDependencies'
  >

/** `owner` passes the environment's own fence only when its migration journal is on disk. */
export function preflightLanydMigrationExport(
  store: LanydMigrationPreflightStore,
  targetId: string,
  owner?: { environmentId: string; recorded: boolean },
  /** COMPAT(legacy-relay-bridge): leases a bridged proof left running for the bridge. */
  bridgedPtyIds: readonly string[] = []
): LanydMigrationPreflight {
  const resolved = resolveLanydPreflightTarget(store, targetId, owner)
  if ('result' in resolved) {
    return resolved.result
  }
  const { target } = resolved
  const blockers: LanydMigrationBlocker[] = [...collectTargetCatalogBlockers(store, target)]
  const terminalLeases = store
    .getSshRemotePtyLeases(targetId)
    .filter((lease) => isLiveSshPtyLease(lease) && !bridgedPtyIds.includes(lease.ptyId))
    .map(({ ptyId, worktreeId, tabId, leafId, state, updatedAt }) => ({
      ptyId,
      worktreeId,
      tabId,
      leafId,
      state,
      updatedAt
    }))
  if (terminalLeases.length > 0) {
    // A relay PTY cannot move to lanyd; its work must finish first.
    blockers.push({
      code: 'lanyd_migration_direct_ssh_terminal_leases',
      category: 'live-or-unverifiable',
      terminalLeases
    })
  }
  blockers.push(
    ...collectUntransferredDependentBlockers(store, createLanydMigrationManifest(store, target))
  )
  return {
    targetId,
    targetLabel: target.label,
    claimable: !blockers.some(isBlockingLanydMigrationBlocker),
    blockers
  }
}

/** Confirmed Move anyway can leave saved state, but desktop drafts that cannot be left still block. */
export function leaveBehindClearsLanydMigrationBlockers(
  store: LanydMigrationPreflightStore & Pick<Store, 'createLanydMigrationLeaveBehindView'>,
  targetId: string,
  bridgedPtyIds: readonly string[] = [],
  isBridgedPaneLease?: LanydMigrationPaneLeasePredicate
): boolean {
  const view = store.createLanydMigrationLeaveBehindView(targetId)
  const preflight = preflightLanydMigrationExport(
    {
      ...view,
      getSshTarget: (id) => store.getSshTarget(id),
      getSshRemotePtyLeases: (id) => store.getSshRemotePtyLeases(id)
    },
    targetId,
    undefined,
    bridgedPtyIds
  )
  const target = store.getSshTarget(targetId)
  return (
    preflight.claimable &&
    target !== undefined &&
    preservesLanydMigrationBridgedPanes(
      createLanydMigrationManifest(view, target).payload,
      store.getSshRemotePtyLeases(targetId),
      bridgedPtyIds,
      isBridgedPaneLease
    )
  )
}

/** Only saved state blocks: a confirmed "Move anyway" may leave it on this desktop. */
export function onlyLeavableLanydMigrationBlockers(
  blockers: readonly LanydMigrationBlocker[]
): boolean {
  const blocking = blockers.filter(isBlockingLanydMigrationBlocker)
  return (
    blocking.length > 0 &&
    blocking.every((blocker) => blocker.code === 'lanyd_migration_dependent_state')
  )
}

export function isBlockingLanydMigrationBlocker(blocker: LanydMigrationBlocker): boolean {
  return (
    blocker.category !== 'drainable-static-state' &&
    blocker.code !== 'lanyd_migration_saved_port_forwards'
  )
}
