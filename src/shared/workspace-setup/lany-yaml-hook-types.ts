import type { ProjectSecretDeclaration } from '../project/project-config-types'

export type SetupRunPolicy = 'ask' | 'run-by-default' | 'skip-by-default'
export type SetupAgentStartupPolicy = 'start-immediately' | 'wait-for-setup'
export type HookCommandSourcePolicy = 'shared-only' | 'local-only' | 'run-both'

export type LanyProjectCommand = {
  name: string
  command: string
  description?: string
  port?: number
  icon?: string
}

export type LanyHooks = {
  scripts: {
    setup?: string // Runs after worktree is created
    initialize?: string // Runs on fresh checkout / cloud snapshot build
    refresh?: string // Runs when a cached checkout moves to a newer commit
    archive?: string // Runs before worktree is archived
  }
  setupAgentStartupPolicy?: SetupAgentStartupPolicy
  issueCommand?: string // Shared default command for linked GitHub issues
  defaultTabs?: LanyDefaultTabTemplate[] // Terminal tabs to create once for a new worktree
  commands?: LanyProjectCommand[] // Named on-demand project commands (test, lint, dev, etc.)
  secrets?: ProjectSecretDeclaration[] // Portable secret names only (never values or vault refs)
  environmentRecipes?: LanyVmRecipe[] // Project-scoped per-workspace environment recipes
  environmentRecipeDiagnostics?: LanyVmRecipeDiagnostic[] // Non-fatal validation issues from environmentRecipes
  worktree?: LanyWorktreeDefaults // Project-scoped defaults applied when a worktree is created
}

export type LanyWorktreeDefaults = {
  // Share large rebuildable directories such as node_modules across worktrees instead of copying installs.
  sharedDirectories?: string[]
  // Copy untracked files matching these relative paths/patterns (e.g. .env.local) into new worktrees.
  include?: string[]
}

export type LanyDefaultTabTemplate = {
  title?: string
  color?: string
  command?: string
}

export type EphemeralVmCheckoutMode = 'lany-worktree' | 'provisioned-root'

export type LanyVmRecipe = {
  id: string
  name: string
  create: string
  checkoutMode?: EphemeralVmCheckoutMode
  description?: string
  suspend?: string
  resume?: string
  destroy?: string
  destroyDisabled?: boolean
  // Per-mode wall-clock limits; lany.yaml accepts one number for every mode or a per-mode map.
  timeoutSeconds?: LanyVmRecipeTimeoutSeconds
  // Opt-in allowlist of Lany Agent's environment variables the scripts receive (plus a safe base set).
  // Omitted means scripts inherit the full environment.
  passEnv?: string[]
}

export type LanyVmRecipeLifecycleMode = 'create' | 'suspend' | 'resume' | 'destroy'

export type LanyVmRecipeTimeoutSeconds = Partial<Record<LanyVmRecipeLifecycleMode, number>>

export type LanyVmRecipeDiagnostic = {
  index: number
  field?: string
  message: string
}

export type RepoHookSettings = {
  // Retain the old hook-UI mode so persisted state reads without migration.
  mode: 'auto' | 'override'
  setupRunPolicy?: SetupRunPolicy
  setupAgentStartupPolicy?: SetupAgentStartupPolicy
  commandSourcePolicy?: HookCommandSourcePolicy
  scripts: {
    setup: string
    archive: string
  }
}

export type PersistedTrustedLanyHookEntry = {
  contentHash: string
  approvedAt: number
  /** Earlier approvals, newest first, so switching between branches' scripts doesn't re-prompt. */
  previousContentHashes?: string[]
}

export type PersistedTrustedLanyHookRepo = {
  all?: {
    approvedAt: number
  }
  setup?: PersistedTrustedLanyHookEntry
  initialize?: PersistedTrustedLanyHookEntry
  refresh?: PersistedTrustedLanyHookEntry
  commands?: PersistedTrustedLanyHookEntry
  archive?: PersistedTrustedLanyHookEntry
  issueCommand?: PersistedTrustedLanyHookEntry
  vmRecipe?: PersistedTrustedLanyHookEntry
}

export type PersistedTrustedLanyHooks = Record<string, PersistedTrustedLanyHookRepo>
