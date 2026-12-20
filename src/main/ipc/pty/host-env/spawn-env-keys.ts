import { LANY_AGENT_SESSION_ID_ENV } from '../../../../shared/agent-session/lifecycle/launch/agent-session-caller-env'
import { CLAUDE_HOOK_PLUGIN_DIR_ENV } from '../../../../shared/agent-hook-listener/providers/claude/claude-hook-plugin'
import { LANY_STRUCTURED_SESSION_ENV } from '../../../../shared/agent-launch/environment/structured-session-marker'
import {
  LANY_SCRUB_SAFE_LAUNCH_ENV,
  LANY_SCRUB_SAFE_PANE_ENV
} from '../../../../shared/agent-hook-listener/transport/agent-hook-scrub-safe-env'

export const AGENT_HOOK_RUNTIME_ENV_KEYS = [
  'LANY_AGENT_HOOK_PORT',
  'LANY_AGENT_HOOK_TOKEN',
  'LANY_AGENT_HOOK_ENV',
  'LANY_AGENT_HOOK_VERSION',
  'LANY_AGENT_HOOK_TRANSPORT',
  'LANY_AGENT_HOOK_ENDPOINT',
  CLAUDE_HOOK_PLUGIN_DIR_ENV,
  // Remove the reverted inherited path still present in older PTYs (#2778).
  'LANY_CLAUDE_AGENT_STATUS_SETTINGS'
] as const

export const AGENT_PANE_HOOK_ENV_KEYS = [
  'LANY_PANE_KEY',
  'LANY_TAB_ID',
  'LANY_WORKTREE_ID',
  'LANY_AGENT_LAUNCH_TOKEN',
  LANY_SCRUB_SAFE_PANE_ENV,
  LANY_SCRUB_SAFE_LAUNCH_ENV,
  ...AGENT_HOOK_RUNTIME_ENV_KEYS
] as const

// Inherited structured-session IDs would make every pane claim the parent orchestration caller.
export const LANY_AGENT_SESSION_CALLER_ENV_KEYS = [
  LANY_AGENT_SESSION_ID_ENV,
  LANY_STRUCTURED_SESSION_ENV
] as const
