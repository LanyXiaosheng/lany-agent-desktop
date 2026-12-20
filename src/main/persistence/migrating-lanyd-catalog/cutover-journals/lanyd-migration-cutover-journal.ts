/** Persist journals in owner-only profile sidecars: older profile schemas drop unknown fields but retain fences, so an in-profile journal could vanish on downgrade. Unreadable journals fail closed. */
import {
  MAX_LANYD_MIGRATION_SOURCE_CUTOVERS,
  isRetainedLanydMigrationSourceCutover,
  parseLanydMigrationSourceCutover,
  type LanydMigrationSourceCutover
} from '../../../../shared/lanyd-migration/lanyd-migration-source-cutover'
import {
  createMigrationJournalDirectory,
  orderMigrationJournalChain
} from './migration-journal-directory'

class LanydMigrationCutoverJournalUnreadableError extends Error {
  constructor(detail: string) {
    super(`The migration journal cannot be read, so the SSH host stays fenced: ${detail}`)
    this.name = 'LanydMigrationCutoverJournalUnreadableError'
  }
}

type JournalChangeListener = (userDataPath: string) => void
let journalChangeListener: JournalChangeListener | null = null

export function setLanydMigrationJournalChangeListener(
  listener: JournalChangeListener | null
): void {
  journalChangeListener = listener
}

const journals = createMigrationJournalDirectory({
  directoryName: 'lanyd-migration-cutovers',
  // A manifest carries catalog rows and dormant session state, never scrollback bytes.
  maxFileBytes: 16 * 1024 * 1024,
  parse: parseLanydMigrationSourceCutover,
  unreadable: (detail) => new LanydMigrationCutoverJournalUnreadableError(detail),
  onChange: (userDataPath) => journalChangeListener?.(userDataPath)
})

export function lanydMigrationCutoverJournalDirectory(userDataPath: string): string {
  return journals.directory(userDataPath)
}

/** Never skip an unreadable or untrusted journal. */
export function listLanydMigrationSourceCutovers(
  userDataPath: string
): LanydMigrationSourceCutover[] {
  return journals.list(userDataPath)
}

export function findLanydMigrationSourceCutoverForTarget(
  userDataPath: string,
  sshTargetId: string
): LanydMigrationSourceCutover | null {
  const chain = listLanydMigrationCutoverChainForTarget(userDataPath, sshTargetId)
  return chain.at(-1) ?? null
}

/** Oldest first; throws unless the target's journals form one chain of delta moves. */
export function listLanydMigrationCutoverChainForTarget(
  userDataPath: string,
  sshTargetId: string
): LanydMigrationSourceCutover[] {
  const matches = listLanydMigrationSourceCutovers(userDataPath).filter(
    (cutover) => cutover.sshTargetId === sshTargetId
  )
  return orderMigrationJournalChain(
    matches,
    (detail) => new LanydMigrationCutoverJournalUnreadableError(detail),
    `SSH target ${sshTargetId}`
  )
}

/** Flush before returning so later fence writes always have a durable journal. */
export function writeLanydMigrationSourceCutover(
  userDataPath: string,
  cutover: LanydMigrationSourceCutover
): void {
  const parsed = parseLanydMigrationSourceCutover(cutover)
  const existing = listLanydMigrationSourceCutovers(userDataPath)
  // Finished retained cutovers can wait two releases; only in-flight journals count toward the bound.
  const inFlight = existing.filter(
    (entry) => entry.phase !== 'source-retired' && !isRetainedLanydMigrationSourceCutover(entry)
  )
  if (
    !existing.some((entry) => entry.migrationId === parsed.migrationId) &&
    inFlight.length >= MAX_LANYD_MIGRATION_SOURCE_CUTOVERS
  ) {
    throw new Error('lanyd_migration_cutover_capacity_exceeded')
  }
  journals.write(userDataPath, parsed)
}

export function removeLanydMigrationSourceCutover(userDataPath: string, migrationId: string): void {
  journals.remove(userDataPath, migrationId)
}

export function removeLanydMigrationJournalsForDestination(
  userDataPath: string,
  sshTargetId: string,
  environmentId: string
): void {
  for (const cutover of listLanydMigrationSourceCutovers(userDataPath)) {
    if (cutover.sshTargetId === sshTargetId && cutover.destinationEnvironmentId === environmentId) {
      removeLanydMigrationSourceCutover(userDataPath, cutover.migrationId)
    }
  }
}
