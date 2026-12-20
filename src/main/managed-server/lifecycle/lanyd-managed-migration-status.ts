import {
  isRetainedLanydMigrationSourceCutover,
  type LanydMigrationSourceCutover
} from '../../../shared/lanyd-migration/lanyd-migration-source-cutover'
import {
  getLanydSshDeployment,
  type KnownRuntimeEnvironment
} from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import { listLanydMigrationSourceCutovers } from '../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'

type LanydManagedPendingMigration = {
  migrationId: string
  environmentId: string
  name: string
  sshTargetId: string
  phase: LanydMigrationSourceCutover['phase']
  startedAt: string
}

/** Unreadable journals must not look like absent migrations. */
export function listPendingManagedLanydMigrations(
  userDataPath: string
): LanydManagedPendingMigration[] {
  return (
    listLanydMigrationSourceCutovers(userDataPath)
      // Committed/retained journals preserve downgrade recovery, not pending migration work.
      .filter(
        (cutover) =>
          cutover.phase !== 'source-retired' && !isRetainedLanydMigrationSourceCutover(cutover)
      )
      .map((cutover) => ({
        migrationId: cutover.migrationId,
        environmentId: cutover.destinationEnvironmentId,
        name: cutover.destinationName,
        sshTargetId: cutover.sshTargetId,
        phase: cutover.phase,
        startedAt: cutover.startedAt
      }))
  )
}

export function findIncompleteManagedLanydMigration(
  userDataPath: string,
  environmentId: string
): LanydManagedPendingMigration | null {
  return (
    listPendingManagedLanydMigrations(userDataPath).find(
      (migration) => migration.environmentId === environmentId
    ) ?? null
  )
}

export function environmentMatchesManagedLanydCutover(
  environment: KnownRuntimeEnvironment,
  cutover: LanydMigrationSourceCutover
): boolean {
  const deployment = getLanydSshDeployment(environment)
  return (
    environment.id === cutover.destinationEnvironmentId &&
    environment.name === cutover.destinationName &&
    deployment?.sshTargetId === cutover.sshTargetId &&
    deployment.sshTargetGeneration === cutover.sshTargetGeneration
  )
}
