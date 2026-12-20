import {
  redactRuntimeEnvironment,
  type KnownRuntimeEnvironment
} from '../../../shared/remote-runtime/host-catalog/runtime-environments'

import type { LanydManagedRollbackResult } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { probeActiveLanydReadiness } from '../activation/lanyd-active-readiness'
import { CURRENT_LANYD_DAEMON_PROTOCOL } from '../activation/lanyd-daemon-protocol-crossing'
import {
  managedLanydInstallDir,
  managedLanydSlot,
  resolveLinkedLanydContext
} from './lanyd-managed-runtime-context'

import { readRemoteLanydBuildHash } from '../install/lanyd-remote-build-hash'
import { rollbackLanyd } from '../install/lanyd-remote-rollback'
import { collectManagedTerminalCensus } from './lanyd-terminal-census-client'
import { updateTerminalCounts } from '../activation/lanyd-fenced-stop'
import { rollbackLiveChatRefusal } from './lanyd-rollback-admission'
import { findIncompleteManagedLanydMigration } from './lanyd-managed-migration-status'
import { latestLanydMigrationInto } from '../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-rollback-mark'
import { refreshMaintainedLanydPairing } from './lanyd-maintenance-pairing-refresh'

import {
  type LifecycleArgs,
  withManagedLanydLifecycle,
  followLaunchedServerPort
} from './lanyd-managed-lifecycle'

export async function rollbackManagedLanydEnvironment(
  userDataPath: string,
  args: LifecycleArgs
): Promise<LanydManagedRollbackResult> {
  return await withManagedLanydLifecycle(
    userDataPath,
    args.selector,
    async ({ environment, deployment }) => {
      const context = await resolveLinkedLanydContext(environment, deployment, args.signal)
      const record = context.activationRecord
      const target = record.previous
      if (!target) {
        return {
          outcome: 'refused',
          code: 'lanyd_rollback_no_target',
          reason: 'This server has no previous version to roll back to.'
        }
      }
      const crossing = migrationRollbackRefusal(userDataPath, environment, record.activatedAt)
      if (crossing) {
        return crossing
      }
      const slot = managedLanydSlot(context, deployment.remotePort, args.signal)
      const targetDir = managedLanydInstallDir(context, target)
      const { countFirst, ...recount } = updateTerminalCounts((options) =>
        collectManagedTerminalCensus(userDataPath, environment, record, undefined, options)
      )
      // Recount under lock before rollback stop; this initial census closes no admission.
      const census = await countFirst()
      const chats = rollbackLiveChatRefusal(census)
      if (chats) {
        return chats
      }
      // Require idle because this client cannot prove the older build's daemon protocol attaches to live terminals.
      if (census.liveSessions !== 0) {
        return {
          outcome: 'refused',
          code:
            census.liveSessions === null
              ? 'lanyd_rollback_census_unavailable'
              : 'lanyd_rollback_terminals_running',
          reason:
            census.liveSessions === null
              ? 'The server could not count its terminals and kept chats. Retry when it answers.'
              : 'Close any terminals or kept chats on this server before rolling it back.'
        }
      }
      const targetBuildHash = await readRemoteLanydBuildHash(slot, targetDir)
      const result = await rollbackLanyd({
        ...slot,
        record,
        census,
        ...recount,
        targetBuildHash,
        targetDaemonProtocol: CURRENT_LANYD_DAEMON_PROTOCOL
      })
      if (result.outcome !== 'rolled-back') {
        return result
      }
      const readiness = await probeActiveLanydReadiness(
        { ...slot, remoteInstallDir: targetDir },
        { buildHash: targetBuildHash, fullVersion: result.target }
      )
      const updated = await refreshMaintainedLanydPairing(userDataPath, environment.id, readiness)
      await followLaunchedServerPort(userDataPath, environment.id)
      return {
        outcome: 'rolled-back',
        environment: redactRuntimeEnvironment(updated),
        activeVersion: result.target,
        discarded: result.discarded
      }
    }
  )
}

/** A post-activation migration is absent from the rollback snapshot; restoring it would discard imported state. */
function migrationRollbackRefusal(
  userDataPath: string,
  environment: KnownRuntimeEnvironment,
  activatedAt: string | null
): LanydManagedRollbackResult | null {
  if (findIncompleteManagedLanydMigration(userDataPath, environment.id)) {
    return {
      outcome: 'refused',
      code: 'lanyd_rollback_migration_in_progress',
      reason: 'A migration into this server is still running. Finish it before rolling back.'
    }
  }
  const migratedAt = latestLanydMigrationInto(userDataPath, environment)
  if (migratedAt && (activatedAt === null || Date.parse(activatedAt) < Date.parse(migratedAt))) {
    return {
      outcome: 'refused',
      code: 'lanyd_rollback_crosses_migration',
      reason:
        "The previous version's state predates the projects migrated onto this server; " +
        'rolling back would lose them. Deploy forward instead.'
    }
  }
  return null
}
