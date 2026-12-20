import type { PersistedState } from '../../../../shared/lany-profiles/persisted-state-types'

import {
  type LanydMigrationDormantStatePayload,
  serializeLanydMigrationValue
} from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import { canonicalWorktreeIdentity } from '../../../../shared/worktree/identity'
import { composeWorktreeHostIdentity } from '../../../../shared/worktree/host-qualified-identity'
import { omitDefaultWorktreeMetaFields } from '../../../../shared/worktree/metadata/meta-persisted-defaults'

export function assertLanydDestinationCanonicalMetadata(
  state: PersistedState,
  entries: LanydMigrationDormantStatePayload['worktreeMeta']
): void {
  for (const { worktreeId, meta } of entries) {
    const alias = composeWorktreeHostIdentity('local', worktreeId)
    const identities = state.worktreeIdentityAliases?.[alias] ?? []
    const expectedKey = meta.instanceId
      ? canonicalWorktreeIdentity({
          worktreeId,
          executionHostId: 'local',
          instanceId: meta.instanceId
        })
      : undefined
    const candidates = new Set([
      ...identities,
      ...(expectedKey && state.worktreeMetaByIdentity?.[expectedKey] ? [expectedKey] : [])
    ])
    if (
      candidates.size > 1 ||
      [...candidates].some((key) => {
        const current = state.worktreeMetaByIdentity?.[key]
        return (
          !current ||
          key !== expectedKey ||
          serializeLanydMigrationValue(omitDefaultWorktreeMetaFields(current)) !==
            serializeLanydMigrationValue(omitDefaultWorktreeMetaFields(meta))
        )
      })
    ) {
      throw new Error(`lanyd_migration_dormant_id_conflict:worktree_meta:${worktreeId}`)
    }
  }
}
