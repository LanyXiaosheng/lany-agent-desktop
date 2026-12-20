import type { LanydMigrationCatalogState } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'

export async function resolveDurableLanydCatalogMutation(
  mutate: () => Promise<LanydMigrationCatalogState>,
  read: () => Promise<LanydMigrationCatalogState>,
  accepted: (state: LanydMigrationCatalogState) => boolean
) {
  try {
    return await mutate()
  } catch (mutationError) {
    let observed: LanydMigrationCatalogState
    try {
      observed = await read()
    } catch {
      throw mutationError
    }
    if (!accepted(observed)) {
      throw mutationError
    }
  }
  // State reads may reflect unflushed mutations; an idempotent acknowledgment proves durability.
  return mutate()
}
