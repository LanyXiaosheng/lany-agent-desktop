/** Legacy SSH omits source.kind to preserve signed bytes/digests. Other kinds must set kind and omit sshTargetId:
 * older destinations strip unknown fields, then fail parsing instead of importing a non-SSH source as SSH. */
import type {
  LanydMigrationLocalWslManifestSource,
  LanydMigrationManifestSource,
  LanydMigrationSshManifestSource
} from './lanyd-migration-manifest'
import { LANYD_MIGRATION_LOCAL_WSL_SOURCE_RUNTIME_CAPABILITY } from '../remote-runtime/protocol/lanyd-runtime-capabilities'

export const LANYD_MIGRATION_SSH_RELAY_SOURCE_KIND = 'ssh-relay' as const

/** Non-SSH kinds and the destination capability that proves a destination parses each one. */
export const LANYD_MIGRATION_SOURCE_KIND_CAPABILITIES = {
  'local-wsl': LANYD_MIGRATION_LOCAL_WSL_SOURCE_RUNTIME_CAPABILITY
} as const

export type LanydMigrationNonSshSourceKind = keyof typeof LANYD_MIGRATION_SOURCE_KIND_CAPABILITIES
export type LanydMigrationSourceKind =
  | typeof LANYD_MIGRATION_SSH_RELAY_SOURCE_KIND
  | LanydMigrationNonSshSourceKind

export const LANYD_MIGRATION_SOURCE_KIND_UNKNOWN = 'lanyd_migration_source_kind_unknown'

/** A manifest source as it travels: this build may not know every field a newer peer signed. */
export type LanydMigrationWireSource = Readonly<Record<string, unknown>>

export function lanydMigrationManifestSourceKind(
  source: LanydMigrationWireSource
): LanydMigrationSourceKind {
  if (source.kind === undefined) {
    return LANYD_MIGRATION_SSH_RELAY_SOURCE_KIND
  }
  // An explicit 'ssh-relay' is refused too: SSH has exactly one encoding, so one digest.
  if (isNonSshSourceKind(source.kind)) {
    return source.kind
  }
  throw new Error(LANYD_MIGRATION_SOURCE_KIND_UNKNOWN)
}

function isNonSshSourceKind(kind: unknown): kind is LanydMigrationNonSshSourceKind {
  return typeof kind === 'string' && Object.hasOwn(LANYD_MIGRATION_SOURCE_KIND_CAPABILITIES, kind)
}

/** The capability a destination must advertise before it may see this source; null for SSH. */
export function requiredLanydMigrationSourceCapability(
  source: LanydMigrationWireSource
): string | null {
  const kind = lanydMigrationManifestSourceKind(source)
  return kind === LANYD_MIGRATION_SSH_RELAY_SOURCE_KIND
    ? null
    : LANYD_MIGRATION_SOURCE_KIND_CAPABILITIES[kind]
}

export function isLanydMigrationLocalWslSource(
  source: LanydMigrationManifestSource
): source is LanydMigrationLocalWslManifestSource {
  return 'kind' in source && source.kind === 'local-wsl'
}

/** For the SSH conversion's own steps: a WSL manifest reaching them is a bug, never a fallback. */
export function requireLanydMigrationSshSource(
  source: LanydMigrationManifestSource
): LanydMigrationSshManifestSource {
  if (isLanydMigrationLocalWslSource(source)) {
    throw new Error('lanyd_migration_source_not_ssh')
  }
  return source
}
