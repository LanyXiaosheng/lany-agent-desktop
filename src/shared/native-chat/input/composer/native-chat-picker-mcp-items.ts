import { stripUnsafeDisplayCharacters } from '../../../text/display-text-safety'
import { sliceAtCodeUnitLimit } from '../../../text/surrogate-safe-text-slice'

export type NativeChatMcpServerSuggestion = {
  id: string
  /** Display name from Settings or agent config, e.g. `Cloudflare`, `Codegraph`. */
  name: string
  /** Endpoint URL or launch command, e.g. `mcp.cloudflare.com/mcp`. */
  detail?: string
  /** Where this server comes from: Lany Agent Settings or an agent's own config. */
  source: 'lany' | 'agent'
  /** Whether this server is enabled for the active agent and workspace. */
  enabledForChat: boolean
  status?: 'ready' | 'signed-in' | 'needs-sign-in' | 'key-missing' | 'disabled'
  /** Agent ids declaring a discovered server when `source === 'agent'`. */
  agents?: readonly string[]
}

export type NativeChatMcpPickerItem = {
  kind: 'mcp'
  id: string
  /** Searchable canonical name (`mcp:<slug>`). */
  name: string
  /** Human-readable server name (`Cloudflare`). */
  serverName: string
  /** Inserted slash keyword (`/mcp:cloudflare`). */
  token: string
  description?: string
  aliases?: readonly string[]
  source: 'lany' | 'agent'
  enabledForChat: boolean
  status?: NativeChatMcpServerSuggestion['status']
  agents?: readonly string[]
}

/** Turn a display server name (`Cloudflare`, `My DB`) into a clean `/mcp:<slug>` suffix. */
export function mcpServerPickerSlug(name: string): string {
  const cleaned = stripUnsafeDisplayCharacters(name)
    .trim()
    .toLowerCase()
    .replace(/[\s/\\:]+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return cleaned || 'server'
}

function sanitizeText(value: string, maxLength: number): string {
  return sliceAtCodeUnitLimit(stripUnsafeDisplayCharacters(value), maxLength)
}

export function toNativeChatMcpPickerEntries(
  mcpServers: readonly NativeChatMcpServerSuggestion[]
): { item: NativeChatMcpPickerItem; stableOrder: number }[] {
  return mcpServers.map((server, index) => {
    const slug = mcpServerPickerSlug(server.name)
    const displayName = sanitizeText(server.name, 80)
    const lowerName = displayName.toLowerCase()
    const aliases = [...new Set([slug, lowerName, 'mcp'].filter(Boolean))]
    return {
      item: {
        kind: 'mcp' as const,
        id: `mcp:${server.id}`,
        name: `mcp:${slug}`,
        serverName: displayName,
        token: `/mcp:${slug}`,
        description: server.detail ? sanitizeText(server.detail, 240) : undefined,
        aliases,
        source: server.source,
        enabledForChat: server.enabledForChat,
        ...(server.status ? { status: server.status } : {}),
        ...(server.agents ? { agents: server.agents } : {})
      },
      stableOrder: index
    }
  })
}
