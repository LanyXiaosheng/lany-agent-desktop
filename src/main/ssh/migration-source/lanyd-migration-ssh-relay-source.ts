import { LANYD_MIGRATION_SSH_RELAY_SOURCE_KIND } from '../../../shared/lanyd-migration/lanyd-migration-source-kind'
import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import { collectLanydMigrationSourceCatalog } from '../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-source-catalog'
import type { Store } from '../../persistence/loading-store/store'
import { createLanydMigrationManifest } from '../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-migration-manifest-export'
import { IDENTITY_LANYD_MIGRATION_PATH_REWRITER } from '../../persistence/migrating-lanyd-catalog/path-rewrite/lanyd-migration-path-rewrite'
import type {
  LanydMigrationSource,
  LanydMigrationSourceCutoverPort
} from '../../managed-server/migration/cutover/lanyd-migration-source'
import { assertLanydMigrationSourceUnchanged } from './lanyd-migration-source-assertions'
import {
  fenceLanydMigrationSource,
  releaseLanydMigrationFence,
  resolveLanydMigrationFence
} from './lanyd-migration-source-fence'
import {
  assessLanydMigrationTerminals,
  retireProvenExitedLeases,
  type CensusHostRelayTerminals
} from './lanyd-migration-terminal-gate'
import type { SshTargetLanydClaims } from '../targets/ssh-target-lanyd-claims'
import type { LanydMigrationPreflightStore } from '../targets/ssh-target-lanyd-preflight'
import type { LanydMigrationPaneLeasePredicate } from './lanyd-migration-bridged-panes'

type SshRelayCutoverDeps = {
  userDataPath: string
  store: LanydMigrationPreflightStore
  claims: SshTargetLanydClaims
  /** Rebuild copied stores for every check so later edits remain visible. */
  freshSource?: () => LanydMigrationPreflightStore
  signal?: AbortSignal
}

export function sshRelayMigrationCutoverPort(
  deps: SshRelayCutoverDeps
): LanydMigrationSourceCutoverPort {
  return {
    verifyFence: (cutover) =>
      assertLanydMigrationSourceUnchanged(
        { userDataPath: deps.userDataPath, store: deps.freshSource?.() ?? deps.store },
        cutover
      ),
    releaseFence: (cutover) => releaseLanydMigrationFence(deps, cutover)
  }
}

export function createSshRelayMigrationSource(
  deps: SshRelayCutoverDeps & {
    store: LanydMigrationPreflightStore &
      Pick<Store, 'getSshRemotePtyLeases' | 'markSshRemotePtyLease'>
    target: SshTarget
    /** Every relay endpoint on the host's account; without it exit can never be proven. */
    censusHost?: CensusHostRelayTerminals | null
    isBridgedPaneLease?: LanydMigrationPaneLeasePredicate
  }
): LanydMigrationSource {
  const { userDataPath, store, target } = deps
  return {
    ...sshRelayMigrationCutoverPort(deps),
    kind: LANYD_MIGRATION_SSH_RELAY_SOURCE_KIND,
    journalKey: target.id,
    collectCatalog: () => collectLanydMigrationSourceCatalog(store, target),
    exportManifest: (options = {}) =>
      createLanydMigrationManifest(store, target, {
        ...options,
        rewrite: IDENTITY_LANYD_MIGRATION_PATH_REWRITER
      }),
    assessTerminals: () => assessLanydMigrationTerminals(store, target.id, deps.censusHost),
    retireProvenExitedTerminals: (proof) => retireProvenExitedLeases(store, target.id, proof),
    resolveFence: () => resolveLanydMigrationFence(userDataPath, target),
    acquireFence: (args) =>
      fenceLanydMigrationSource({
        userDataPath,
        store,
        claims: deps.claims,
        targetId: target.id,
        isBridgedPaneLease: deps.isBridgedPaneLease,
        ...args
      })
  }
}
