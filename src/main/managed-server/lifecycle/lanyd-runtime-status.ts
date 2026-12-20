import type { LanydManagedRuntimeStatus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { runTargetLifecycle } from '../../ipc/ssh/ssh-target-lifecycle-queue'
import type { LanydActivationTransaction } from '../activation/lanyd-activation-transaction'
import { readLanydActivationTransaction } from '../activation/lanyd-activation-transaction-store'
import {
  requireManagedLanydEnvironment,
  resolveLinkedLanydContext
} from './lanyd-managed-runtime-context'
import { currentManagedLanydUpdateDeferral } from './lanyd-managed-update-deferrals'
import { findIncompleteManagedLanydMigration } from './lanyd-managed-migration-status'
import { collectManagedTerminalCensus } from './lanyd-terminal-census-client'
import { UNVERIFIABLE_LANYD_TERMINAL_CENSUS } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { bundledManagedLanydVersion } from './lanyd-managed-auto-update'
import { availableManagedLanydUpdate } from './lanyd-managed-update-decision'

/** Read host records without repairing them. */
export async function getManagedLanydRuntimeStatus(
  userDataPath: string,
  selector: string,
  signal?: AbortSignal,
  options: { terminalCensus?: boolean } = {}
): Promise<LanydManagedRuntimeStatus> {
  const { environment, deployment } = await requireManagedLanydEnvironment(userDataPath, selector)
  const { status, record, serverTarget } = await runTargetLifecycle(
    deployment.sshTargetId,
    async () => {
      const context = await resolveLinkedLanydContext(environment, deployment, signal)
      const record = context.activationRecord
      const transaction = await readLanydActivationTransaction({
        conn: context.connection,
        host: context.host,
        remoteHome: context.remoteHome,
        signal
      })
      const status: LanydManagedRuntimeStatus = {
        environmentId: environment.id,
        sshTargetId: context.target.id,
        activeVersion: record.active,
        activeAppVersion: record.active ? (record.activeAppVersion ?? null) : null,
        previousVersion: record.previous,
        activatedAt: record.activatedAt,
        rollbackAvailable: Boolean(record.previous && record.snapshot),
        recovery: transaction ? managedRecoveryStatus(transaction) : null,
        terminals:
          options.terminalCensus === false
            ? UNVERIFIABLE_LANYD_TERMINAL_CENSUS
            : await collectManagedTerminalCensus(userDataPath, environment, record),
        migration: migrationStatus(userDataPath, environment.id),
        deferredUpdate: currentManagedLanydUpdateDeferral(environment.id, record)
      }
      return { status, record, serverTarget: context.serverTarget }
    }
  )
  // Outside the host queue: hashing the local template must not hold up host actions.
  // A local template fault hides only the offer, never the host's status.
  const candidateVersion = await bundledManagedLanydVersion(serverTarget).catch(() => null)
  return {
    ...status,
    availableUpdate: availableManagedLanydUpdate({
      record,
      candidateVersion,
      appVersion: getAppEnvironment().getVersion(),
      deferredCandidateVersion: status.deferredUpdate?.candidateVersion ?? null
    })
  }
}

function managedRecoveryStatus(
  transaction: LanydActivationTransaction
): NonNullable<LanydManagedRuntimeStatus['recovery']> {
  switch (transaction.operation) {
    case 'activate':
      return {
        operation: transaction.operation,
        phase: transaction.phase,
        version: transaction.candidateVersion,
        startedAt: transaction.startedAt
      }
    case 'rollback':
      return {
        operation: transaction.operation,
        phase: transaction.phase,
        version: transaction.targetVersion,
        startedAt: transaction.startedAt
      }
    case 'decommission':
      return {
        operation: transaction.operation,
        phase: transaction.phase,
        version: transaction.activeVersion,
        startedAt: transaction.startedAt
      }
  }
}

function migrationStatus(
  userDataPath: string,
  environmentId: string
): LanydManagedRuntimeStatus['migration'] {
  const migration = findIncompleteManagedLanydMigration(userDataPath, environmentId)
  return migration
    ? { migrationId: migration.migrationId, phase: migration.phase, startedAt: migration.startedAt }
    : null
}
