// Validate blob contents before commit; install only advertised kinds after durable commit.
import { servesWslMovedPaneHistory } from '../../../lanyd/migration/lanyd-migration-wsl-destination'
import { readFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import type { LanydMigrationBlobKind } from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import type { LanydMigrationManifest } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import {
  LANYD_MIGRATION_TERMINAL_RESTORE_HINTS_KEY,
  parseLanydMigrationTerminalRestoreHintsText,
  type LanydMigrationTerminalRestoreHint
} from '../../../../shared/lanyd-migration/lanyd-migration-terminal-restore-hints'
import { syncDirectoryDurablySync } from '../../../filesystem/durable-file-write'
import {
  getLanydMigrationReceivedBlobPath,
  stagedLanydMigrationBlobFiles
} from './lanyd-migration-blob-staging'
import {
  lanydMigrationStagingKey,
  type LanydMigrationRequestIdentity
} from './lanyd-migration-staged-file'
import {
  assertLanydMigrationShellHistoryValid,
  installLanydMigrationShellHistory
} from '../terminal-history/lanyd-shell-history-installer'
import {
  assertLanydMigrationTerminalHistoryValid,
  installLanydMigrationTerminalHistory
} from '../terminal-history/lanyd-terminal-history-installer'
import type {
  LanydTerminalRestoreHintPlacement,
  LanydTerminalRestoreHintStore
} from '../terminal-history/lanyd-terminal-restore-hint-store'

type LanydMigrationStagedBlobFile = {
  key: string
  path: string
  manifest: LanydMigrationManifest
}

type LanydMigrationBlobContentCheck = (file: LanydMigrationStagedBlobFile) => void

const UTF8 = new TextDecoder('utf-8', { fatal: true })

const BLOB_CONTENT_CHECKS: Partial<Record<LanydMigrationBlobKind, LanydMigrationBlobContentCheck>> =
  {
    'terminal-restore-hints': ({ path }) => {
      parseLanydMigrationTerminalRestoreHintsText(decodeUtf8(readFileSync(path)))
    },
    'shell-history': ({ key, path, manifest }) => {
      assertLanydMigrationShellHistoryValid(key, path, manifest.payload)
    },
    'terminal-history': ({ key, path, manifest }) => {
      assertLanydMigrationTerminalHistoryValid(key, path, manifest)
    }
  }

/** Reject malformed content before commit while the source still owns everything. */
export function assertLanydMigrationBlobContentsValid(
  manifest: LanydMigrationManifest,
  root: string
): void {
  for (const { descriptor, path } of stagedLanydMigrationBlobFiles(manifest, root)) {
    const check = BLOB_CONTENT_CHECKS[descriptor.blobKind]
    if (!check) {
      continue
    }
    try {
      check({ key: descriptor.key, path, manifest })
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      throw new Error(`lanyd_migration_blob_content_invalid:${descriptor.blobKind}:${reason}`)
    }
  }
}

export type LanydMigrationBlobInstall = {
  migration: LanydMigrationRequestIdentity
  root: string
  terminalRestoreHints: LanydTerminalRestoreHintStore
  /** This host's getHistoryRoot(). */
  shellHistoryRoot: string
  /** This host's `getDaemonHistoryDir()`, where its terminals' checkpoints live. */
  terminalHistoryRoot: string
  /** The shell binary a new pane on this host would actually run. */
  paneShellPath: () => string
  /** Defer without runtime evidence: shells surviving a restart could overwrite installed history. */
  worktreeHasLiveShells?: (worktreeId: string) => boolean
  deferredShellHistoryWorktreeIds: Set<string>
  paneWorktreeId: (paneKey: string) => string | null
  /** The workspace's folder on this host, or null when it is not here. */
  workspacePath: (worktreeId: string) => string | null
  now: number
}

/** Retain failed blobs for retry; installed-migration markers prevent consumed hints from reviving. */
export function installLanydMigrationReceivedBlobs(install: LanydMigrationBlobInstall): void {
  let firstError: unknown = null
  // Keep failures independent so other blob kinds can still install.
  for (const installKind of [
    installTerminalRestoreHints,
    installShellHistory,
    removeImportedAutomationRunHistory
  ]) {
    try {
      installKind(install)
    } catch (error) {
      firstError ??= error
    }
  }
  if (firstError !== null) {
    throw firstError
  }
}

// The durable commit already holds these runs; the blob only served that commit.
function removeImportedAutomationRunHistory(install: LanydMigrationBlobInstall): void {
  rmSync(
    getLanydMigrationReceivedBlobPath(install.root, install.migration, {
      blobKind: 'automation-run-history',
      key: 'migration'
    }),
    { force: true }
  )
}

/** A failure keeps the blob for the next install; callers serialize these so two never race on one blob. */
export async function installLanydMigrationReceivedTerminalHistory(
  install: LanydMigrationBlobInstall
): Promise<void> {
  // Only a WSL host advertises terminal history, so no other destination should hold any.
  if (!servesWslMovedPaneHistory()) {
    return
  }
  await installLanydMigrationTerminalHistory({
    migration: install.migration,
    root: install.root,
    historyRoot: install.terminalHistoryRoot,
    paneWorktreeId: install.paneWorktreeId,
    workspacePath: install.workspacePath,
    now: install.now
  })
}

function installShellHistory(install: LanydMigrationBlobInstall): void {
  if (!install.worktreeHasLiveShells) {
    return
  }
  installLanydMigrationShellHistory({
    migration: install.migration,
    root: install.root,
    historyRoot: install.shellHistoryRoot,
    paneShellPath: install.paneShellPath,
    worktreeHasLiveShells: install.worktreeHasLiveShells,
    deferredWorktreeIds: install.deferredShellHistoryWorktreeIds,
    now: install.now
  })
}

function installTerminalRestoreHints(install: LanydMigrationBlobInstall): void {
  const path = getLanydMigrationReceivedBlobPath(install.root, install.migration, {
    blobKind: 'terminal-restore-hints',
    key: LANYD_MIGRATION_TERMINAL_RESTORE_HINTS_KEY
  })
  let bytes: Buffer
  try {
    bytes = readFileSync(path)
  } catch {
    return
  }
  const migrationKey = lanydMigrationStagingKey(install.migration)
  if (!install.terminalRestoreHints.hasInstalledMigration(migrationKey)) {
    try {
      const document = parseLanydMigrationTerminalRestoreHintsText(decodeUtf8(bytes))
      install.terminalRestoreHints.install(
        { migrationKey, migrationId: install.migration.migrationId },
        placeHints(document.hints, install.paneWorktreeId),
        install.now
      )
    } catch (error) {
      if (!isHintFormatError(error)) {
        throw error
      }
      // Pre-commit validation passed; damaged hints can only fall back to the default folder now.
      console.error(
        `[lanyd-migration] dropped unreadable terminal restore hints for ${install.migration.migrationId}:`,
        error
      )
    }
  }
  rmSync(path, { force: true })
  syncDirectoryDurablySync(dirname(path))
}

// Drop hints whose panes have no worktree on this host.
function placeHints(
  hints: readonly LanydMigrationTerminalRestoreHint[],
  paneWorktreeId: (paneKey: string) => string | null
): LanydTerminalRestoreHintPlacement[] {
  return hints.flatMap((hint) => {
    const worktreeId = paneWorktreeId(hint.paneKey)
    return worktreeId ? [{ ...hint, worktreeId }] : []
  })
}

function decodeUtf8(bytes: Buffer): string {
  try {
    return UTF8.decode(bytes)
  } catch {
    throw new Error('lanyd_migration_terminal_restore_hints_not_utf8')
  }
}

function isHintFormatError(error: unknown): boolean {
  return error instanceof Error && error.message.startsWith('lanyd_migration_terminal_restore_')
}
