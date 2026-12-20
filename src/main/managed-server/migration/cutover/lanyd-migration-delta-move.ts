/** Journal only additions made after conversion to the same server; retain the full journal chain and source rows. Stage conflicts leave the changed mark and source intact; uncertain outcomes keep the journal for resume. */
import {
  LANYD_MIGRATION_SOURCE_CUTOVER_VERSION,
  type LanydMigrationSourceCutover
} from '../../../../shared/lanyd-migration/lanyd-migration-source-cutover'
import type { LanydDeltaMoveResult } from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { recordManagedLanydMigration } from '../../../../shared/remote-runtime/host-store/runtime-environment-managed-lanyd-store'
import type { KnownRuntimeEnvironment } from '../../../../shared/remote-runtime/host-catalog/runtime-environments'
import type { SshTarget } from '../../../../shared/remote-runtime/ssh/ssh-types'
import type { Store } from '../../../persistence/loading-store/store'
import {
  abortLanydMigrationCutover,
  commitLanydMigrationDestination,
  type LanydMigrationCutoverContext,
  type LanydMigrationDestinationCatalog
} from './lanyd-migration-cutover-coordinator'
import {
  findLanydMigrationSourceCutoverForTarget,
  listLanydMigrationCutoverChainForTarget,
  removeLanydMigrationSourceCutover,
  writeLanydMigrationSourceCutover
} from '../../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'
import {
  committedLanydMigrationChain,
  lanydDeltaSourceStore,
  planLanydDeltaMove,
  unfinishedLanydDelta,
  type LanydDeltaMovePlan
} from './lanyd-migration-delta-plan'
import { assertLanydMigrationRequestFits } from '../catalog/lanyd-migration-request-budget'
import { retainLanydMigrationSource } from '../../../persistence/migrating-lanyd-catalog/retained-source/lanyd-migration-source-retention'
import {
  assessLanydMigrationTerminals,
  type LanydMigrationTerminalVerdict,
  retireProvenExitedLeases,
  type CensusHostRelayTerminals
} from '../../../ssh/migration-source/lanyd-migration-terminal-gate'
import {
  currentLanydSourceFingerprint,
  lanydCatalogFingerprint,
  unmovedLanydSourceRows,
  withKeptLanydSourceRows
} from '../../../persistence/migrating-lanyd-catalog/retained-source/lanyd-retained-source'
import { collectLanydMigrationSourceCatalog } from '../../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-source-catalog'
import type { SshTargetLanydClaims } from '../../../ssh/targets/ssh-target-lanyd-claims'
import { lanydMigrationRefusalReason } from './lanyd-migration-refusal-reason'
import { errorMessage } from '../../../../shared/errors/error-message'

type LanydDeltaMoveArgs = {
  userDataPath: string
  store: Store
  claims: SshTargetLanydClaims
  target: SshTarget
  environment: KnownRuntimeEnvironment
  /** Build the destination after opening its tunnel: re-pairing during open can replace commit credentials. */
  connectDestination: () => Promise<LanydMigrationDestinationCatalog>
  /** Host census proves exit or identifies terminals preserved by the legacy bridge. */
  censusHost?: CensusHostRelayTerminals | null
  /** Serialize journal-through-commit with all other lifecycle changes to this host. */
  runTargetLifecycle: <T>(targetId: string, operation: () => Promise<T>) => Promise<T>
  now?: () => Date
}

export async function runLanydDeltaMove(args: LanydDeltaMoveArgs): Promise<LanydDeltaMoveResult> {
  const { userDataPath, store, target } = args
  const now = args.now ?? (() => new Date())
  const plan = planLanydDeltaMove(userDataPath, store, target, { now })
  // Capture baseline with the manifest before awaiting so both describe the same source.
  const planned = currentLanydSourceFingerprint(store, target)
  if (!plan.resumes && plan.added.length === 0) {
    return refuse('lanyd_delta_nothing_new', 'An older build added nothing new to move.')
  }
  if (plan.blockers.length > 0) {
    return {
      ...refuse('lanyd_migration_preflight_blocked', lanydMigrationRefusalReason(plan.blockers)),
      blockers: plan.blockers
    }
  }
  if (!plan.resumes) {
    // Reject before journaling or an unsendable delta could pin the fence permanently.
    assertLanydMigrationRequestFits({ manifest: plan.manifest })
  }
  const terminals = await assessLanydMigrationTerminals(store, target.id, args.censusHost)
  if (terminals.verdict !== 'exited' && terminals.verdict !== 'bridged') {
    return refuse('lanyd_migration_terminals', terminals.reason)
  }
  const settled: SettledTerminals = terminals
  retireProvenExitedLeases(store, target.id, terminals)
  return args.runTargetLifecycle(target.id, async () => {
    // Another move may have journaled or finished while waiting for the lifecycle lock.
    const changedAt = store.getSshTarget(target.id)?.lanydFence?.sourceChangedAt
    const head = findLanydMigrationSourceCutoverForTarget(userDataPath, target.id)
    if (!changedAt || head?.migrationId !== (plan.resumes ?? plan.head).migrationId) {
      return refuse('lanyd_delta_superseded', 'Another move of this host ran first.')
    }
    // Source remains writable before fencing; edits during census must not silently become the manifest's baseline.
    if (!plan.resumes && planned !== currentLanydSourceFingerprint(store, target)) {
      return refuse(
        'lanyd_delta_source_changed',
        'This host changed while the move was starting. Try the move again.'
      )
    }
    const cutover = plan.resumes ?? journalDelta(args, plan, planned, settled, now)
    return commitDelta(args, plan, cutover, changedAt, now)
  })
}

type SettledTerminals = Extract<LanydMigrationTerminalVerdict, { verdict: 'exited' | 'bridged' }>

function journalDelta(
  args: LanydDeltaMoveArgs,
  plan: LanydDeltaMovePlan,
  planned: string,
  terminals: SettledTerminals,
  now: () => Date
): LanydMigrationSourceCutover {
  const timestamp = now().toISOString()
  const cutover: LanydMigrationSourceCutover = {
    version: LANYD_MIGRATION_SOURCE_CUTOVER_VERSION,
    migrationId: plan.manifest.migrationId,
    phase: 'source-fenced',
    startedAt: timestamp,
    updatedAt: timestamp,
    destinationEnvironmentId: plan.environmentId,
    destinationName: plan.head.destinationName,
    sshTargetId: args.target.id,
    sshTargetGeneration: plan.head.sshTargetGeneration,
    manifestSha256: plan.manifest.manifestSha256,
    provenPtyIds: terminals.verdict === 'exited' ? terminals.provenPtyIds : [],
    // COMPAT(legacy-relay-bridge): a move leaves relay terminals running for the bridge too.
    ...(terminals.verdict === 'bridged' ? { bridgedPtyIds: terminals.bridgedPtyIds } : {}),
    supersedesMigrationId: plan.head.migrationId,
    // Retained rows must match the whole source captured with this manifest.
    sourceBaselineFingerprint: planned,
    manifest: plan.manifest
  }
  writeLanydMigrationSourceCutover(args.userDataPath, cutover)
  return cutover
}

async function commitDelta(
  args: LanydDeltaMoveArgs,
  plan: LanydDeltaMovePlan,
  cutover: LanydMigrationSourceCutover,
  changedAt: string,
  now: () => Date
): Promise<LanydDeltaMoveResult> {
  const { userDataPath, store, target } = args
  // Clear the changed mark and freeze source for the move.
  store.updateSshTarget(target.id, { lanydFence: { environmentId: plan.environmentId } })
  await args.claims.flush()
  // Record before any new/resumed commit so rollback cannot cross the migration.
  await recordManagedLanydMigration(userDataPath, plan.environmentId, now().toISOString())
  let destination: LanydMigrationDestinationCatalog
  try {
    destination = await args.connectDestination()
  } catch (error) {
    // No request reached the server; keep the journal for later resume.
    await restoreChangedMark(args, cutover, changedAt)
    throw error
  }
  const context: LanydMigrationCutoverContext = {
    userDataPath,
    store: plan.source,
    freshSource: () => lanydDeltaSourceStore(store, target, plan.moved, cutover.manifest),
    claims: args.claims,
    destination,
    now
  }
  try {
    const committed = await commitLanydMigrationDestination(context, cutover.migrationId)
    if (committed.phase !== 'destination-committed' && committed.phase !== 'source-retired') {
      throw new Error(`lanyd_migration_commit_not_proven:${committed.phase}`)
    }
  } catch (error) {
    const released = await releaseUncommittedDelta(args, context, cutover, changedAt)
    if (released === 'released') {
      return refuse('lanyd_delta_refused_by_server', errorMessage(error))
    }
    if (released === 'kept') {
      throw error
    }
  }
  await retainLanydMigrationSource(userDataPath, cutover.migrationId, store, now)
  return { outcome: 'moved', migrationId: cutover.migrationId }
}

/** Release only on proven destination absence; otherwise retain journal for resume. Restore the host's changed mark either way. */
async function releaseUncommittedDelta(
  args: LanydDeltaMoveArgs,
  context: LanydMigrationCutoverContext,
  cutover: LanydMigrationSourceCutover,
  changedAt: string
): Promise<'released' | 'committed' | 'kept'> {
  const restoreMark = (): Promise<void> => restoreChangedMark(args, cutover, changedAt)
  try {
    const result = await abortLanydMigrationCutover(context, cutover.migrationId, async () => {
      // Restore the mark first so a crash during journal removal leaves a resumable marked host.
      await restoreMark()
      removeLanydMigrationSourceCutover(args.userDataPath, cutover.migrationId)
    })
    return result.outcome === 'released' ? 'released' : 'committed'
  } catch {
    await restoreMark()
    return 'kept'
  }
}

async function restoreChangedMark(
  args: Pick<LanydDeltaMoveArgs, 'store' | 'claims'>,
  cutover: LanydMigrationSourceCutover,
  changedAt: string
): Promise<void> {
  args.store.updateSshTarget(cutover.sshTargetId, {
    lanydFence: { environmentId: cutover.destinationEnvironmentId, sourceChangedAt: changedAt }
  })
  await args.claims.flush()
}

/** Keep older-build changes only in retained profile rows. */
export async function keepLanydServerVersion(args: {
  userDataPath: string
  store: Store
  claims: SshTargetLanydClaims
  target: SshTarget
}): Promise<void> {
  const environmentId = args.target.lanydFence?.environmentId
  const chain = listLanydMigrationCutoverChainForTarget(args.userDataPath, args.target.id)
  if (unfinishedLanydDelta(chain)) {
    // Unfinished moves may already have copied rows; only commit/abort can decide.
    throw new Error('lanyd_delta_move_unfinished')
  }
  const head = committedLanydMigrationChain(chain).at(-1)
  if (!environmentId || !args.target.lanydFence?.sourceChangedAt || !head) {
    throw new Error('lanyd_delta_not_changed')
  }
  const current = collectLanydMigrationSourceCatalog(args.store, args.target)
  const unmoved = unmovedLanydSourceRows(current, committedLanydMigrationChain(chain))
  writeLanydMigrationSourceCutover(args.userDataPath, {
    ...withKeptLanydSourceRows(head, unmoved),
    // Explicit reconcile accepts the current retained source as the new baseline.
    sourceBaselineFingerprint: lanydCatalogFingerprint(current)
  })
  args.store.updateSshTarget(args.target.id, { lanydFence: { environmentId } })
  await args.claims.flush()
}

function refuse(
  code: string,
  reason: string
): Extract<LanydDeltaMoveResult, { outcome: 'refused' }> {
  return { outcome: 'refused', code, reason }
}
