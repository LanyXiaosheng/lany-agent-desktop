/** Injected session identity resolves the orchestration caller without guessing a terminal. Valid only on the same host/user: refuse claims across SSH, pairing or WSL, and omit it from SSH passthrough. */
import { LANY_SESSION_ADDRESS_PREFIX } from '../../identity/lany-session-address-prefix'
import { isStructuredWorkerHandle } from '../../../orchestration/workers/structured-worker-handle'
import { LANY_STRUCTURED_SESSION_ENV } from '../../../agent-launch/environment/structured-session-marker'
import {
  RUNTIME_SOURCE_ID_ENV,
  RUNTIME_SOURCE_INCARNATION_ENV,
  RUNTIME_SOURCE_PROFILE_PATH_ENV
} from '../../../remote-runtime/host-catalog/runtime-source-env'

export const LANY_AGENT_SESSION_ID_ENV = 'LANY_AGENT_SESSION_ID'

/** The reservation token distinguishes its live child from a process that reused the PID. */
export const LANY_AGENT_SESSION_SPAWN_TOKEN_ENV = 'LANY_AGENT_SESSION_SPAWN_TOKEN'

/** Set per session by a tool process several chats share, which can't carry any one chat's identity:
 *  Lany Agent's CLI trades it with this host for that session's identity once per command. */
export const LANY_AGENT_SESSION_TOOL_TOKEN_ENV = 'LANY_AGENT_SESSION_TOOL_TOKEN'

/** Set on a shared ACP server process whose tools read their per-session token from disk. */
export const LANY_SHARED_TOOL_PROCESS_PROVIDER_ENV = 'LANY_SHARED_TOOL_PROCESS_PROVIDER'

/** Set on an ACP agent process whose synced host MCP bridges are delivered at session open. */
export const LANY_ACP_DIRECT_MCP_AGENT_ENV = 'LANY_ACP_DIRECT_MCP_AGENT'

/** Where Lany Agent publishes each session of a shared tool process: the variable that names the tool's
 *  session, the process's home (and its default) and the folder under it. A bot's file says so, so
 *  Lany Agent's CLI refuses a bot's tool whose token never arrived instead of running it as the owner. */
export const SHARED_TOOL_PROCESS_SESSION_FILES = [
  {
    provider: 'hermes',
    // A delegated subagent and the rest of a compressed turn get a new session id; the chat id stays.
    sessionIdEnvs: ['HERMES_SESSION_ID', 'HERMES_SESSION_CHAT_ID'],
    homeEnv: 'HERMES_HOME',
    defaultHome: '.hermes',
    dir: 'lany-sessions',
    readsTokenFromFile: false
  },
  {
    provider: 'antigravity',
    // Shared `agy acp` exports these to every tool shell without a plugin.
    sessionIdEnvs: ['ANTIGRAVITY_CONVERSATION_ID'],
    homeEnv: 'ANTIGRAVITY_APP_DATA_DIR',
    defaultHome: '.gemini/antigravity-cli',
    dir: 'lany-sessions',
    readsTokenFromFile: true
  }
] as const
/** The session ids Lany Agent writes and reads as file names. */
export const SHARED_TOOL_PROCESS_SESSION_ID_PATTERN = '[A-Za-z0-9_-][A-Za-z0-9_.-]{0,199}'
/** Set in a bot session's published file; never an environment name, so it is never injected. */
export const SHARED_TOOL_PROCESS_BOT_FIELD = 'lanyBot'
/** Set in a shared tool process session's published file to inject per-chat visuals instructions. */
export const SHARED_TOOL_PROCESS_VISUALS_PROMPT_FIELD = 'lanyVisualsPrompt'

/** A bot run's key to Lany Agent's bot tool relay; the host names the calling bot by it, never by the session id. */
export const BOT_TOOLS_TOKEN_ENV = 'LANY_BOT_TOOLS_TOKEN'

/** A non-bot session's key to the relay for its host's MCP servers; it names no bot. */
export const MCP_TOKEN_ENV = 'LANY_MCP_TOKEN'

/** Which runtime the `lany` CLI targets; an inherited one points a child's CLI at another Lany Agent. */
export const REMOTE_RUNTIME_SELECTOR_ENV_KEYS = [
  'LANY_ENVIRONMENT',
  'LANY_PAIRING_CODE',
  'LANY_REMOTE_PAIRING'
] as const

/** The names that route Lany Agent's CLI, as the seal sets them; a shared process's tools need them too,
 *  and one the seal left unset must not keep the value of whoever started the shared process. */
export const SHARED_TOOL_PROCESS_CLI_ENV: readonly string[] = [
  LANY_STRUCTURED_SESSION_ENV,
  'LANY_USER_DATA_PATH',
  'LANY_CLI_COMMAND',
  ...REMOTE_RUNTIME_SELECTOR_ENV_KEYS,
  RUNTIME_SOURCE_ID_ENV,
  RUNTIME_SOURCE_INCARNATION_ENV,
  RUNTIME_SOURCE_PROFILE_PATH_ENV
]

/** What names the calling chat or bot: a process other chats share must never carry one chat's. */
export const CALLER_IDENTITY_ENV: readonly string[] = [
  LANY_AGENT_SESSION_ID_ENV,
  'LANY_TERMINAL_HANDLE',
  BOT_TOOLS_TOKEN_ENV,
  MCP_TOKEN_ENV
]

export function readInjectedBotToken(
  env: Readonly<Record<string, string | undefined>> = process.env
): string | undefined {
  const value = env[BOT_TOOLS_TOKEN_ENV]?.trim()
  return value ? value : undefined
}

export function readInjectedAgentSessionId(
  env: Readonly<Record<string, string | undefined>> = process.env
): string | undefined {
  const value = env[LANY_AGENT_SESSION_ID_ENV]?.trim()
  return value ? value : undefined
}

/** Match the resolved host mailbox address: workers retain their minted handle; other sessions use lany_session_id:<id>. The CLI cannot call the host resolver. */
export function injectedSessionAddress(
  env: Readonly<Record<string, string | undefined>> = process.env
): string | undefined {
  const sessionId = readInjectedAgentSessionId(env)
  if (!sessionId) {
    return undefined
  }
  const ownHandle = env.LANY_TERMINAL_HANDLE
  return isStructuredWorkerHandle(ownHandle)
    ? ownHandle
    : `${LANY_SESSION_ADDRESS_PREFIX}${sessionId}`
}
