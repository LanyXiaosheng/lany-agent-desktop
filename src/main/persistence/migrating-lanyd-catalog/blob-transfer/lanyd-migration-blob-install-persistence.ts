import { LANYD_MIGRATION_BLOB_KIND_CONTRACTS } from '../../../../shared/lanyd-migration/lanyd-migration-blob-transfer'
import type { LanydMigrationManifest } from '../../../../shared/lanyd-migration/lanyd-migration-manifest'
import type { PersistedState } from '../../../../shared/lany-profiles/persisted-state-types'
import { parsePaneKey } from '../../../../shared/workspace-layout/stable-pane-id'
import { getDaemonHistoryDir } from '../../../daemon/launch/daemon-launch-paths'
import { getHistoryRoot } from '../../../pty/history/terminal-history-paths'
import type { StoreRuntimeState } from '../../loading-store/store-runtime-state'
import {
  findLanydMigrationImportReceipt,
  isLanydMigrationCommitDurable
} from '../catalog-commit/lanyd-catalog-receipt-ledger'
import {
  installLanydMigrationReceivedBlobs,
  installLanydMigrationReceivedTerminalHistory,
  type LanydMigrationBlobInstall
} from './lanyd-migration-blob-installers'
import { listLanydMigrationReceivedBlobNames } from './lanyd-migration-blob-staging'
import {
  lanydMigrationStagingKey,
  type LanydMigrationRequestIdentity
} from './lanyd-migration-staged-file'

type LanydMigrationBlobInstallRuntime = Pick<
  StoreRuntimeState,
  | 'state'
  | 'lanydMigrationBlobRoot'
  | 'lanydTerminalRestoreHints'
  | 'paneShellPath'
  | 'deferredShellHistoryWorktreeIds'
  | 'writeGeneration'
  | 'lastDurableWriteGeneration'
  | 'lanydMigrationCommitWriteGenerations'
>

type ClockOptions = { now?: () => Date }
type InstallOptions = ClockOptions & {
  /** Defer history installation while shells run in its worktree. */
  worktreeHasLiveShells?: (worktreeId: string) => boolean
}

const lanydMigrationBlobInstallContext = Symbol('LanydMigrationBlobInstallPersistence')
type LanydMigrationBlobInstallContext = {
  runtime: LanydMigrationBlobInstallRuntime
  /** One terminal-history install at a time, so two never race on a blob; it never rejects. */
  terminalHistoryInstalls: Promise<void>
  /** Migrations queued but not started: a repeated trigger (state polls) adds no second install. */
  queuedTerminalHistory: Set<string>
}

export class LanydMigrationBlobInstallPersistence {
  readonly [lanydMigrationBlobInstallContext]: LanydMigrationBlobInstallContext

  constructor(runtime: LanydMigrationBlobInstallRuntime) {
    this[lanydMigrationBlobInstallContext] = {
      runtime,
      terminalHistoryInstalls: Promise.resolve(),
      queuedTerminalHistory: new Set()
    }
  }

  /** Settles once every terminal-history install queued so far has finished or failed. */
  whenLanydMigrationTerminalHistoryInstalled(): Promise<void> {
    return this[lanydMigrationBlobInstallContext].terminalHistoryInstalls
  }

  /** Wait for durable commit or a restart could lose both the catalog and its consumed blobs. */
  installLanydMigrationReceivedBlobs(
    manifest: LanydMigrationManifest,
    options: InstallOptions = {}
  ): void {
    const receipt = findLanydMigrationImportReceipt(
      this[lanydMigrationBlobInstallContext].runtime.state,
      manifest
    )
    if (receipt?.manifestSha256 !== manifest.manifestSha256) {
      return
    }
    installCommitted(this[lanydMigrationBlobInstallContext], manifest, options)
  }

  /** Recover interrupted installs; disk-loaded receipts already prove durability. */
  installPendingLanydMigrationReceivedBlobs(options: InstallOptions = {}): void {
    const context = this[lanydMigrationBlobInstallContext]
    const { runtime } = context
    for (const receipt of [
      ...(runtime.state.lanydMigrationImportReceipts ?? []),
      ...(runtime.state.lanydMigrationEvictedReceipts ?? [])
    ]) {
      try {
        installCommitted(context, receipt, options)
      } catch (error) {
        console.error(
          `[lanyd-migration] installing received blobs for ${receipt.migrationId} failed:`,
          error
        )
      }
    }
  }

  /** Only the runtime installs pending shell history. */
  hasPendingLanydMigrationShellHistory(): boolean {
    const { runtime } = this[lanydMigrationBlobInstallContext]
    return [
      ...(runtime.state.lanydMigrationImportReceipts ?? []),
      ...(runtime.state.lanydMigrationEvictedReceipts ?? [])
    ].some((receipt) =>
      listLanydMigrationReceivedBlobNames(
        runtime.lanydMigrationBlobRoot,
        receipt,
        'shell-history'
      ).some((key) => LANYD_MIGRATION_BLOB_KIND_CONTRACTS['shell-history'].key.test(key))
    )
  }

  installDeferredLanydMigrationShellHistory(
    worktreeId: string,
    options: InstallOptions = {}
  ): void {
    const { runtime } = this[lanydMigrationBlobInstallContext]
    if (runtime.deferredShellHistoryWorktreeIds.has(worktreeId)) {
      this.installPendingLanydMigrationReceivedBlobs(options)
    }
  }

  /** Read without consuming. */
  peekLanydMigrationTerminalRestoreHint(
    paneKey: string,
    worktreeId: string,
    options: ClockOptions = {}
  ): string | null {
    return this[lanydMigrationBlobInstallContext].runtime.lanydTerminalRestoreHints.peek(
      paneKey,
      worktreeId,
      clock(options)
    )
  }

  /** Consume after spawn, even if it used a different cwd. */
  consumeLanydMigrationTerminalRestoreHint(paneKey: string, options: ClockOptions = {}): void {
    this[lanydMigrationBlobInstallContext].runtime.lanydTerminalRestoreHints.consume(
      paneKey,
      clock(options)
    )
  }
}

function installCommitted(
  context: LanydMigrationBlobInstallContext,
  migration: LanydMigrationRequestIdentity,
  options: InstallOptions
): void {
  if (!isLanydMigrationCommitDurable(context.runtime, migration)) {
    return
  }
  const install = blobInstall(context.runtime, migration, options)
  queueTerminalHistoryInstall(context, install)
  installLanydMigrationReceivedBlobs(install)
}

function queueTerminalHistoryInstall(
  context: LanydMigrationBlobInstallContext,
  install: LanydMigrationBlobInstall
): void {
  const key = lanydMigrationStagingKey(install.migration)
  if (context.queuedTerminalHistory.has(key)) {
    return
  }
  context.queuedTerminalHistory.add(key)
  context.terminalHistoryInstalls = context.terminalHistoryInstalls.then(async () => {
    context.queuedTerminalHistory.delete(key)
    try {
      await installLanydMigrationReceivedTerminalHistory(install)
    } catch (error) {
      console.error(
        `[lanyd-migration] installing terminal history for ${install.migration.migrationId} failed:`,
        error
      )
    }
  })
}

function blobInstall(
  runtime: LanydMigrationBlobInstallRuntime,
  migration: LanydMigrationRequestIdentity,
  options: InstallOptions
): LanydMigrationBlobInstall {
  return {
    migration,
    root: runtime.lanydMigrationBlobRoot,
    terminalRestoreHints: runtime.lanydTerminalRestoreHints,
    shellHistoryRoot: getHistoryRoot(),
    terminalHistoryRoot: getDaemonHistoryDir(),
    paneShellPath: () => runtime.paneShellPath(runtime.state.settings?.terminalDefaultShell),
    worktreeHasLiveShells: options.worktreeHasLiveShells,
    deferredShellHistoryWorktreeIds: runtime.deferredShellHistoryWorktreeIds,
    paneWorktreeId: (paneKey) => findPaneWorktreeId(runtime.state, paneKey),
    workspacePath: (worktreeId) => findWorkspacePath(runtime.state, worktreeId),
    now: clock(options)
  }
}

function clock(options: ClockOptions): number {
  return (options.now ?? (() => new Date()))().getTime()
}

// A git worktree id carries its path; a folder workspace's is on its record.
function findWorkspacePath(state: PersistedState, worktreeId: string): string | null {
  const separator = worktreeId.indexOf('::')
  if (separator > 0) {
    return worktreeId.slice(separator + 2) || null
  }
  return state.folderWorkspaces.find((folder) => folder.id === worktreeId)?.folderPath ?? null
}

// The commit merged the moved session in with its worktree ids unchanged.
function findPaneWorktreeId(state: PersistedState, paneKey: string): string | null {
  const tabId = parsePaneKey(paneKey)?.tabId
  if (!tabId) {
    return null
  }
  const sessions = [state.workspaceSession, ...Object.values(state.workspaceSessionsByHostId ?? {})]
  for (const session of sessions) {
    for (const [worktreeId, tabs] of Object.entries(session?.tabsByWorktree ?? {})) {
      if (tabs.some((tab) => tab.id === tabId)) {
        return worktreeId
      }
    }
  }
  return null
}
