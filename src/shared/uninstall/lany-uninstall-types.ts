/** How this copy of Lany Agent was installed; decides the last step the user takes to delete the app. */
export type LanyUninstallInstallKind =
  | 'mac-app'
  | 'mac-homebrew'
  | 'windows-installer'
  | 'linux-appimage'
  | 'linux-package'
  | 'unknown'

/** One part of the cleanup, run in this order. */
export type LanyUninstallStep =
  | 'agent-hooks'
  | 'cli-command'
  | 'background-service'
  | 'hook-scripts'
  | 'ssh-hosts'
  | 'terminal-daemon'

export const LANY_UNINSTALL_STEPS: readonly LanyUninstallStep[] = [
  'agent-hooks',
  'cli-command',
  'background-service',
  'hook-scripts',
  'ssh-hosts',
  // Last, so no other step depends on it; it ends the user's open terminals.
  'terminal-daemon'
]

/**
 * `kept-shared`: another Lany Agent build still uses it, so it stays.
 * `needs-user`: Lany Agent can't do it from here (an offline SSH host); the entry names what to run.
 */
export type LanyUninstallEntryState = 'present' | 'removed' | 'kept-shared' | 'needs-user' | 'error'

/** A file Lany Agent changes; `lanyData` is set when it sits in Lany Agent's own data folder. */
export type LanyUninstallPath = {
  /** The full path, with the home folder shown as `~`. */
  path: string
  /** `relative` is the part after the account home or the data folder. */
  lanyData: { kind: 'codex-account' | 'app-data'; relative: string } | null
}

export type LanyUninstallAgentEntry = {
  agent: string
  /** Every file Lany Agent changes or deletes for this agent. */
  paths: LanyUninstallPath[]
  state: LanyUninstallEntryState
  /** One short line, e.g. "Permission denied". */
  detail: string | null
}

export type LanyUninstallHostEntry = {
  hostId: string
  label: string
  connected: boolean
  state: LanyUninstallEntryState
  detail: string | null
}

export type LanyUninstallSimpleEntry = {
  /** What the row shows on the right: a path, a command name, or a service label. */
  location: string
  state: LanyUninstallEntryState
  detail: string | null
  /** Internal, not rendered: the directory the background service units were found in when planned. */
  unitDirectory?: string
}

/** What would change, and after a step runs, what did. Steps with nothing to do are null or empty. */
export type LanyUninstallPlan = {
  /** Main retains the approved daemon identities for this preview. */
  readonly planId?: string
  installKind: LanyUninstallInstallKind
  agents: LanyUninstallAgentEntry[]
  cliCommand: (LanyUninstallSimpleEntry & { commandName: string }) | null
  backgroundService: LanyUninstallSimpleEntry | null
  hookScripts: LanyUninstallSimpleEntry | null
  hosts: LanyUninstallHostEntry[]
  /** This machine's terminal daemon, present only while one is running; stopping it ends open terminals. */
  terminalDaemon: LanyUninstallSimpleEntry | null
  /** Set when another Lany Agent build (stable, RC or dev) still uses the shared hooks. */
  otherLanyBuildName: string | null
  /** The app bundle, AppImage or install folder to reveal, when there is one. */
  appPath: string | null
  /** The command that deletes the app when the OS needs one (Homebrew, apt, dnf). */
  removeAppCommand: string | null
}

export type LanyUninstallCommitPlanResult =
  | { status: 'committed'; plan: LanyUninstallPlan }
  | { status: 'reconfirm'; plan: LanyUninstallPlan }

export type LanyUninstallRunStepArgs = {
  step: LanyUninstallStep
  /** Retry only these agents or hosts. */
  only?: string[]
}

export type LanyUninstallFinishAction = 'quit' | 'reveal-app' | 'open-windows-uninstaller'
