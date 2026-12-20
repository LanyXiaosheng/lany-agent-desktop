/** Registered destinations must abort/prove empty, then unregister before fence release so later starts cannot reclaim the host. Never-registered destinations held nothing. */
import { removeManagedLanydEnvironment } from '../../../../shared/remote-runtime/host-store/runtime-environment-managed-lanyd-store'
import { listEnvironments } from '../../../../shared/remote-runtime/host-store/runtime-environment-store'
import type { KnownRuntimeEnvironment } from '../../../../shared/remote-runtime/host-catalog/runtime-environments'
import { closeLanydManagedTunnel } from '../../lifecycle/lanyd-managed-tunnel'
import {
  abortLanydMigrationCutover,
  type LanydMigrationAbortResult,
  type LanydMigrationCutoverContext,
  type LanydMigrationDestinationCatalog
} from './lanyd-migration-cutover-coordinator'
import { findLanydMigrationSourceCutoverForTarget } from '../../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'
import {
  releaseLanydMigrationFence,
  releaseUndeployedMigrationFence
} from '../../../ssh/migration-source/lanyd-migration-source-fence'

export async function abandonLanydConversion(args: {
  userDataPath: string
  store: LanydMigrationCutoverContext['store']
  claims: LanydMigrationCutoverContext['claims']
  targetId: string
  destinationFor: (environment: KnownRuntimeEnvironment) => LanydMigrationDestinationCatalog
}): Promise<LanydMigrationAbortResult | 'none'> {
  const cutover = findLanydMigrationSourceCutoverForTarget(args.userDataPath, args.targetId)
  // Committed delta chains resolve only through the delta flow.
  if (!cutover || cutover.supersedesMigrationId) {
    return 'none'
  }
  const isRegistered = async (id: string): Promise<boolean> =>
    (await listEnvironments(args.userDataPath)).some((entry) => entry.id === id)
  const environment = (await listEnvironments(args.userDataPath)).find(
    (entry) => entry.id === cutover.destinationEnvironmentId
  )
  if (!environment) {
    await releaseUndeployedMigrationFence({ ...args, isDestinationRegistered: isRegistered })
    return 'none'
  }
  const context = { ...args, destination: args.destinationFor(environment) }
  return abortLanydMigrationCutover(context, cutover.migrationId, async (aborted) => {
    await closeLanydManagedTunnel(environment.id).catch(() => undefined)
    await removeManagedLanydEnvironment(args.userDataPath, environment.id)
    await releaseLanydMigrationFence(context, aborted)
  })
}
