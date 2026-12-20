/** Persist journal, fence, then profile flush before remote calls. Crashes may leave a non-authoritative stale journal; a fence without a journal requires destination evidence before release. */
import { randomUUID } from 'node:crypto'
import { getManagedLanydFenceEnvironmentId } from '../../../shared/remote-runtime/ssh/managed-lanyd-ssh-owner'
import type { LanydMigrationBlocker } from '../../../shared/lanyd-migration/lanyd-migration-preflight'
import {
  LANYD_MIGRATION_SOURCE_CUTOVER_VERSION,
  type LanydMigrationSourceCutover
} from '../../../shared/lanyd-migration/lanyd-migration-source-cutover'
import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import { assertLanydMigrationRequestFits } from '../../managed-server/migration/catalog/lanyd-migration-request-budget'
import { createLanydMigrationManifest } from '../../persistence/migrating-lanyd-catalog/source/catalog/lanyd-migration-manifest-export'
import {
  findLanydMigrationSourceCutoverForTarget,
  removeLanydMigrationSourceCutover,
  writeLanydMigrationSourceCutover
} from '../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'
import {
  confirmLanydMigrationTerminalsUnderFence,
  type LanydMigrationTerminalVerdict
} from './lanyd-migration-terminal-gate'
import type { SshTargetLanydClaims } from '../targets/ssh-target-lanyd-claims'
import {
  isBlockingLanydMigrationBlocker,
  preflightLanydMigrationExport,
  type LanydMigrationPreflightStore
} from '../targets/ssh-target-lanyd-preflight'
import { lanydMigrationRefusalReason } from '../../managed-server/migration/cutover/lanyd-migration-refusal-reason'
import {
  preservesLanydMigrationBridgedPanes,
  type LanydMigrationPaneLeasePredicate
} from './lanyd-migration-bridged-panes'

export const LANYD_MIGRATION_LEAVE_BEHIND_TERMINALS = 'lanyd_migration_leave_behind_terminals'
export const LANYD_MIGRATION_LEAVE_BEHIND_TERMINALS_REASON =
  'Move anyway needs every terminal on this host closed first, and Lany Agent could not confirm they all exited. Close them, or end them on the host, then connect again.'

export type LanydMigrationFenceState =
  | { state: 'none' }
  | { state: 'fenced'; cutover: LanydMigrationSourceCutover }
  /** Empty-host deploys record provisioning intent instead of a migration journal. */
  | { state: 'owned-by-deploy'; environmentId: string }
  /** Unexplained ownership requires recovery, never automatic release. */
  | { state: 'fenced-unverifiable'; environmentId: string }
  /** Stale journals grant no staging authority. */
  | { state: 'stale-journal'; cutover: LanydMigrationSourceCutover }

/** Throws when the journal cannot be read: an unreadable record keeps the host fenced. */
export function resolveLanydMigrationFence(
  userDataPath: string,
  target: SshTarget
): LanydMigrationFenceState {
  const cutover = findLanydMigrationSourceCutoverForTarget(userDataPath, target.id)
  const ownerEnvironmentId = getManagedLanydFenceEnvironmentId(target)
  if (cutover) {
    return ownerEnvironmentId === cutover.destinationEnvironmentId &&
      target.generation === cutover.sshTargetGeneration
      ? { state: 'fenced', cutover }
      : { state: 'stale-journal', cutover }
  }
  if (!ownerEnvironmentId) {
    return { state: 'none' }
  }
  return target.lanydProvisioning
    ? { state: 'owned-by-deploy', environmentId: ownerEnvironmentId }
    : { state: 'fenced-unverifiable', environmentId: ownerEnvironmentId }
}

export type LanydMigrationFenceResult =
  | { outcome: 'fenced'; cutover: LanydMigrationSourceCutover; resumed: boolean }
  | {
      outcome: 'refused'
      verdict: 'live' | 'unverifiable'
      code: string
      reason: string
      blockers?: LanydMigrationBlocker[]
    }

export async function fenceLanydMigrationSource(args: {
  userDataPath: string
  store: LanydMigrationPreflightStore
  claims: SshTargetLanydClaims
  targetId: string
  destinationEnvironmentId: string
  destinationName: string
  terminalProof: LanydMigrationTerminalVerdict
  isBridgedPaneLease?: LanydMigrationPaneLeasePredicate
  now?: () => Date
  signal?: AbortSignal
}): Promise<LanydMigrationFenceResult> {
  const target = args.store.getSshTarget(args.targetId)
  if (!target) {
    return refuse('unverifiable', 'lanyd_migration_target_not_found', 'The SSH host is gone.')
  }
  const existing = resolveLanydMigrationFence(args.userDataPath, target)
  if (existing.state === 'fenced') {
    return existing.cutover.destinationEnvironmentId === args.destinationEnvironmentId
      ? { outcome: 'fenced', cutover: existing.cutover, resumed: true }
      : refuse('live', 'lanyd_migration_in_progress', 'Another migration holds this SSH host.')
  }
  if (existing.state !== 'none') {
    return refuse(
      'unverifiable',
      `lanyd_migration_${existing.state.replaceAll('-', '_')}`,
      fenceStateReason(existing)
    )
  }
  const proof = args.terminalProof
  if (proof.verdict !== 'exited' && proof.verdict !== 'bridged') {
    return refuse(proof.verdict, 'lanyd_migration_terminals', proof.reason)
  }
  const preflight = preflightLanydMigrationExport(
    args.store,
    target.id,
    undefined,
    proof.verdict === 'bridged' ? proof.bridgedPtyIds : []
  )
  if (!preflight.claimable) {
    return {
      ...refuse(
        // Only a proven blocker reads live; one that is merely unanswered stays unverifiable.
        preflight.blockers
          .filter(isBlockingLanydMigrationBlocker)
          .every((blocker) => blocker.category === 'live-or-unverifiable')
          ? 'unverifiable'
          : 'live',
        'lanyd_migration_preflight_blocked',
        lanydMigrationRefusalReason(preflight.blockers)
      ),
      blockers: preflight.blockers
    }
  }
  const generation = args.claims.ensureGeneration(target.id)
  const now = (args.now ?? (() => new Date()))().toISOString()
  const manifest = createLanydMigrationManifest(
    args.store,
    { ...target, generation },
    { migrationId: randomUUID(), destinationEnvironmentId: args.destinationEnvironmentId }
  )
  if (
    proof.verdict === 'bridged' &&
    target.managedServerLeaveBehind &&
    !preservesLanydMigrationBridgedPanes(
      manifest.payload,
      args.store.getSshRemotePtyLeases(target.id),
      proof.bridgedPtyIds,
      args.isBridgedPaneLease
    )
  ) {
    return refuse(
      proof.relayVerdict,
      LANYD_MIGRATION_LEAVE_BEHIND_TERMINALS,
      LANYD_MIGRATION_LEAVE_BEHIND_TERMINALS_REASON
    )
  }
  // Reject before journaling so an unsendable manifest cannot pin the fence.
  assertLanydMigrationRequestFits({ manifest })
  const cutover: LanydMigrationSourceCutover = {
    version: LANYD_MIGRATION_SOURCE_CUTOVER_VERSION,
    migrationId: manifest.migrationId,
    phase: 'source-fenced',
    startedAt: now,
    updatedAt: now,
    destinationEnvironmentId: args.destinationEnvironmentId,
    destinationName: args.destinationName,
    sshTargetId: target.id,
    sshTargetGeneration: generation,
    manifestSha256: manifest.manifestSha256,
    provenPtyIds: proof.verdict === 'exited' ? proof.provenPtyIds : [],
    ...(proof.verdict === 'bridged' ? { bridgedPtyIds: proof.bridgedPtyIds } : {}),
    // Capture before commit; this journaled export is the evidence of what the destination receives.
    manifest
  }
  writeLanydMigrationSourceCutover(args.userDataPath, cutover)
  args.claims.fenceForMigration(target.id, args.destinationEnvironmentId, generation)
  await args.claims.flush(args.signal)
  // Recheck under fence for terminals started after the original proof.
  const underFence = confirmLanydMigrationTerminalsUnderFence(
    args.store,
    target.id,
    args.terminalProof
  )
  if (underFence.verdict !== 'exited' && underFence.verdict !== 'bridged') {
    await releaseUnstagedFence(args, cutover)
    return refuse(underFence.verdict, 'lanyd_migration_terminals', underFence.reason)
  }
  return { outcome: 'fenced', cutover, resumed: false }
}

type FenceReleaseArgs = { userDataPath: string; claims: SshTargetLanydClaims; signal?: AbortSignal }

async function releaseUnstagedFence(
  args: FenceReleaseArgs,
  cutover: LanydMigrationSourceCutover
): Promise<void> {
  if (cutover.phase !== 'source-fenced') {
    throw new Error('lanyd_migration_fence_release_after_stage')
  }
  await releaseLanydMigrationFence(args, cutover)
}

/** Drop owner before journal so an interrupted release leaves a harmless stale journal, never unexplained ownership. */
export async function releaseLanydMigrationFence(
  args: FenceReleaseArgs,
  cutover: LanydMigrationSourceCutover
): Promise<void> {
  args.claims.release(cutover.sshTargetId, cutover.destinationEnvironmentId)
  await args.claims.flush(args.signal)
  removeLanydMigrationSourceCutover(args.userDataPath, cutover.migrationId)
}

/** Unregistered destinations could stage nothing; registered destinations must prove durable abort instead. */
export async function releaseUndeployedMigrationFence(args: {
  userDataPath: string
  claims: SshTargetLanydClaims
  targetId: string
  isDestinationRegistered: (environmentId: string) => boolean | Promise<boolean>
  signal?: AbortSignal
}): Promise<'released' | 'none'> {
  const cutover = findLanydMigrationSourceCutoverForTarget(args.userDataPath, args.targetId)
  if (!cutover) {
    return 'none'
  }
  if (await args.isDestinationRegistered(cutover.destinationEnvironmentId)) {
    throw new Error('lanyd_migration_destination_registered')
  }
  await releaseUnstagedFence(args, cutover)
  return 'released'
}

function fenceStateReason(state: LanydMigrationFenceState): string {
  switch (state.state) {
    case 'owned-by-deploy':
      return 'Lany Agent already runs on this SSH host.'
    case 'fenced-unverifiable':
      return 'This SSH host is held for a migration whose record is missing. Recover it from this host’s Lany Agent server first.'
    case 'stale-journal':
      return 'A migration record names this SSH host but its fence is gone. Resolve that migration first.'
    case 'fenced':
    case 'none':
      return 'This SSH host is not in a state a migration can start from.'
  }
}

function refuse(
  verdict: 'live' | 'unverifiable',
  code: string,
  reason: string
): Extract<LanydMigrationFenceResult, { outcome: 'refused' }> {
  return { outcome: 'refused', verdict, code, reason }
}
