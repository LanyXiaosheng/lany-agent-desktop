import { useEffect, useMemo, useState } from 'react'
import { useShallow } from '@/store/shallow'
import { useAppStore } from '../../../../store/index'
import type { AgentType } from '../../../../../../shared/agent-status/contracts/agent-status-types'
import {
  isMcpServerOnInWorkspace,
  mcpServerWorkspaceKeyOf,
  normalizeMcpAgentId,
  type DiscoveredMcpServer
} from '../../../../../../shared/mcp-servers/mcp-servers'
import {
  LEADING_SLASH_TRIGGER,
  MID_PROMPT_SLASH_TRIGGER
} from '../../../../../../shared/native-chat/input/composer/native-chat-picker-triggers'
import type { NativeChatMcpServerSuggestion } from '../../../../../../shared/native-chat/input/composer/native-chat-picker-items'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { onMcpServersChanged } from '@/lib/mcp-servers-changed-window-event'
import {
  discoverMcpServers,
  readMcpServerList,
  type McpServerView
} from '@/runtime/mcp-servers/mcp-servers-client'
import { getRuntimeTargetHostId } from '@/runtime/rpc/targets/runtime-client-target'
import {
  resolveNativeChatSkillDiscoveryContext,
  selectNativeChatSkillStateInputs
} from './native-chat-skill-discovery-context'

type CachedHostMcpCatalog = {
  servers: McpServerView[]
  discovered: DiscoveredMcpServer[]
}

const EMPTY_CATALOG: CachedHostMcpCatalog = { servers: [], discovered: [] }
const EMPTY_SUGGESTIONS: readonly NativeChatMcpServerSuggestion[] = []
const hostMcpCache = new Map<string, CachedHostMcpCatalog>()
const hostInFlight = new Map<string, Promise<CachedHostMcpCatalog>>()

const selectNoInputs = (): null => null

function fetchHostMcpCatalog(
  target: RuntimeClientTarget,
  hostId: string,
  force = false
): Promise<CachedHostMcpCatalog> {
  if (!force) {
    const existing = hostInFlight.get(hostId)
    if (existing) {
      return existing
    }
  }
  const request = Promise.all([
    readMcpServerList(target)
      .then((res) => res.servers)
      .catch(() => [] as McpServerView[]),
    discoverMcpServers(target).catch(() => [] as DiscoveredMcpServer[])
  ])
    .then(([servers, discovered]) => {
      const result = { servers, discovered }
      hostMcpCache.set(hostId, result)
      return result
    })
    .finally(() => {
      if (hostInFlight.get(hostId) === request) {
        hostInFlight.delete(hostId)
      }
    })
  hostInFlight.set(hostId, request)
  return request
}

function buildMcpSuggestions(
  catalog: CachedHostMcpCatalog,
  agent: AgentType,
  worktreeId: string | null
): NativeChatMcpServerSuggestion[] {
  const canonicalAgent = normalizeMcpAgentId(agent)
  const workspaceKey = worktreeId ? mcpServerWorkspaceKeyOf(worktreeId) : null
  const seenNames = new Set<string>()
  const suggestions: NativeChatMcpServerSuggestion[] = []

  for (const server of catalog.servers) {
    const key = server.name.trim().toLowerCase()
    if (key) {
      seenNames.add(key)
    }
    const agentEnabled = !server.agentsOff.includes(canonicalAgent)
    const workspaceEnabled = isMcpServerOnInWorkspace(server.workspaces, workspaceKey)
    const enabledForChat = agentEnabled && workspaceEnabled
    const needsSignIn = server.signIn?.state === 'signed-out' || server.signIn?.state === 'lost'
    const status: NativeChatMcpServerSuggestion['status'] = server.keyMissing
      ? 'key-missing'
      : needsSignIn
        ? 'needs-sign-in'
        : !enabledForChat
          ? 'disabled'
          : server.signIn?.state === 'signed-in'
            ? 'signed-in'
            : 'ready'
    suggestions.push({
      id: server.id,
      name: server.name,
      detail: server.detail,
      source: 'lany',
      enabledForChat,
      status
    })
  }

  for (const discovered of catalog.discovered) {
    const key = discovered.name.trim().toLowerCase()
    if (!key || seenNames.has(key)) {
      continue
    }
    seenNames.add(key)
    const enabledForChat =
      discovered.agents.length === 0 ||
      discovered.agents.some((entry) => normalizeMcpAgentId(entry) === canonicalAgent)
    suggestions.push({
      id: `discovered:${discovered.key}`,
      name: discovered.name,
      detail: discovered.detail,
      source: 'agent',
      enabledForChat,
      status: enabledForChat ? 'ready' : 'disabled',
      agents: discovered.agents
    })
  }

  // Enabled Lany Settings servers lead, then enabled discovered servers, then attention/off servers.
  return suggestions.sort((a, b) => {
    const score = (entry: NativeChatMcpServerSuggestion): number => {
      if (
        entry.source === 'lany' &&
        entry.enabledForChat &&
        entry.status !== 'needs-sign-in' &&
        entry.status !== 'key-missing'
      ) {
        return 0
      }
      if (entry.source === 'agent' && entry.enabledForChat) {
        return 1
      }
      if (entry.source === 'lany') {
        return 2
      }
      return 3
    }
    return score(a) - score(b) || a.name.localeCompare(b.name)
  })
}

/** Loads configured + agent-discovered MCP servers for the `/` picker on demand and updates on Settings changes. */
export function useNativeChatMcpPickerServers(
  agent: AgentType,
  terminalTabId: string,
  beforeCaret: string,
  disabled: boolean,
  launchWorktreeId?: string
): readonly NativeChatMcpServerSuggestion[] {
  const enabled =
    !disabled &&
    (LEADING_SLASH_TRIGGER.test(beforeCaret) || MID_PROMPT_SLASH_TRIGGER.test(beforeCaret))
  const inputs = useAppStore(
    useShallow(enabled ? selectNativeChatSkillStateInputs : selectNoInputs)
  )
  const resolvedContext = useMemo(
    () =>
      inputs
        ? resolveNativeChatSkillDiscoveryContext(inputs, terminalTabId, launchWorktreeId)
        : null,
    [inputs, terminalTabId, launchWorktreeId]
  )
  const runtimeTarget = useMemo<RuntimeClientTarget>(
    () =>
      resolvedContext && resolvedContext.executionHostKind !== 'ssh'
        ? resolvedContext.runtimeTarget
        : { kind: 'local' },
    [resolvedContext]
  )
  const hostId = getRuntimeTargetHostId(runtimeTarget)
  const worktreeId = resolvedContext?.discoveryTarget.worktreeId ?? launchWorktreeId ?? null
  const [catalog, setCatalog] = useState<CachedHostMcpCatalog>(
    () => hostMcpCache.get(hostId) ?? EMPTY_CATALOG
  )
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!enabled) {
      return
    }
    let cancelled = false
    const cached = hostMcpCache.get(hostId)
    if (cached) {
      setCatalog(cached)
    }
    const refresh = (force: boolean) => {
      void fetchHostMcpCatalog(runtimeTarget, hostId, force).then((next) => {
        if (!cancelled) {
          setCatalog(next)
        }
      })
    }
    refresh(revision > 0)
    const stopChanged = onMcpServersChanged(() => {
      hostMcpCache.delete(hostId)
      setRevision((count) => count + 1)
    }, hostId)
    return () => {
      cancelled = true
      stopChanged()
    }
  }, [enabled, hostId, revision, runtimeTarget])

  return useMemo(
    () =>
      enabled && (catalog.servers.length > 0 || catalog.discovered.length > 0)
        ? buildMcpSuggestions(catalog, agent, worktreeId)
        : EMPTY_SUGGESTIONS,
    [agent, catalog, enabled, worktreeId]
  )
}
