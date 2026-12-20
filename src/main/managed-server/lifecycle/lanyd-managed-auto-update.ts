import {
  planManagedLanydAutoUpdate,
  type ManagedLanydAutoUpdateSkip
} from './lanyd-managed-update-decision'
import { LanydCrashLoopError } from './lanyd-managed-crash-loop'
import { materializeLanydArtifact } from '../../lanyd/artifact-slots/lanyd-artifact-materializer'
import {
  LanydArtifactsUnavailableError,
  LanydHostUnsupportedError
} from '../../lanyd/diagnostics/lanyd-host-unavailable'
import { findIncompleteManagedLanydMigration } from './lanyd-managed-migration-status'
import { LANYD_ACTIVATION_FENCE_BUSY_CODE } from '../activation/lanyd-activation-fence-hold'
import { resolveLinkedLanydContext } from './lanyd-managed-runtime-context'
import { runManagedLanydUpdate } from './lanyd-runtime-maintenance'
import { withManagedLanydLifecycle } from './lanyd-managed-lifecycle'
import type { LanydUpdateDeferCode } from '../activation/lanyd-update-plan'
import { readLocalFullVersion } from '../install/remote-versioned-install'

export type ManagedLanydAutoUpdateOutcome =
  | { outcome: 'skipped'; reason: ManagedLanydAutoUpdateSkip }
  | { outcome: 'updated'; activeVersion: string }
  | { outcome: 'deferred'; code: string; reason: string }
  /** Candidate rejection or update failure; consult host state before assuming the incumbent serves. */
  | { outcome: 'failed'; reason: string }

const WAITING_CODES: ReadonlySet<string> = new Set<
  LanydUpdateDeferCode | typeof LANYD_ACTIVATION_FENCE_BUSY_CODE
>([
  LANYD_ACTIVATION_FENCE_BUSY_CODE,
  'lanyd_update_terminals_running',
  'lanyd_update_terminal_census_unavailable',
  'lanyd_update_strands_live_terminals',
  'lanyd_update_daemon_protocol_unverifiable',
  'lanyd_update_ends_in_process_terminals',
  'lanyd_update_chats_running',
  'lanyd_update_chats_uncounted'
])

/** Temporary deferrals retry on later connects; interrupted activations require recovery. */
export function isWaitingLanydUpdateDeferral(code: string): boolean {
  return WAITING_CODES.has(code)
}

export async function autoUpdateManagedLanydEnvironment(
  userDataPath: string,
  args: {
    environmentId: string
    appVersion: string
    /** Read under the lifecycle lock to observe prior overlapping attempts. */
    failedBefore: () => boolean
    onUpdating: () => void
  }
): Promise<ManagedLanydAutoUpdateOutcome> {
  return await withManagedLanydLifecycle(userDataPath, args.environmentId, async (managed) => {
    // Restarting during migration would race cutover staging.
    if (findIncompleteManagedLanydMigration(userDataPath, managed.environment.id)) {
      return { outcome: 'skipped', reason: 'migrating' }
    }
    const context = await resolveLinkedLanydContext(managed.environment, managed.deployment)
    const candidateVersion = await bundledManagedLanydVersion(context.serverTarget)
    const plan = planManagedLanydAutoUpdate({
      record: context.activationRecord,
      candidateVersion,
      appVersion: args.appVersion,
      failedBefore: args.failedBefore()
    })
    if (plan.action === 'skip') {
      return { outcome: 'skipped', reason: plan.reason }
    }
    args.onUpdating()
    let lockedSkip: ManagedLanydAutoUpdateSkip | null = null
    try {
      const result = await runManagedLanydUpdate(userDataPath, managed, context, {
        // Another desktop may activate or stop a newer build during upload; recheck under the fence.
        admitRecord: (record) => {
          const locked = planManagedLanydAutoUpdate({
            record,
            candidateVersion,
            appVersion: args.appVersion,
            failedBefore: false
          })
          if (locked.action === 'update') {
            return null
          }
          lockedSkip = locked.reason
          return `Auto-update skipped under the host fence: ${locked.reason}.`
        }
      })
      if (lockedSkip) {
        return { outcome: 'skipped', reason: lockedSkip }
      }
      if (result.outcome !== 'deferred') {
        return { outcome: 'updated', activeVersion: result.activeVersion }
      }
      return isWaitingLanydUpdateDeferral(result.code)
        ? { outcome: 'deferred', code: result.code, reason: result.reason }
        : { outcome: 'failed', reason: result.reason }
    } catch (error) {
      // The host already runs this build; the brake's reason shows on its server status instead.
      if (error instanceof LanydCrashLoopError) {
        return { outcome: 'skipped', reason: 'current' }
      }
      return { outcome: 'failed', reason: error instanceof Error ? error.message : String(error) }
    }
  })
}

type LanydTarget = Parameters<typeof materializeLanydArtifact>[0]

// Packaged templates cannot change during this session; avoid repeated hashing.
const bundledVersions = new Map<LanydTarget, Promise<string | null>>()

/** This build's lanyd version for `target`; null when the build bundles none for it. */
export function bundledManagedLanydVersion(target: LanydTarget): Promise<string | null> {
  let version = bundledVersions.get(target)
  if (!version) {
    version = materializeLanydArtifact(target).then(readLocalFullVersion, (error: unknown) => {
      if (
        error instanceof LanydHostUnsupportedError ||
        error instanceof LanydArtifactsUnavailableError
      ) {
        return null
      }
      throw error
    })
    // A transient local failure must not stick for the session.
    version.catch(() => bundledVersions.delete(target))
    bundledVersions.set(target, version)
  }
  return version
}
