import { describe, expect, it } from 'vitest'
import type { DiscoveredSkill } from '../../../skills/discovery/skills'
import {
  buildNativeChatPickerItems,
  preferredNativeChatPickerIndex
} from './native-chat-picker-items'

function skill(name: string, folder: string, description: string | null = null): DiscoveredSkill {
  const directoryPath = `/Users/me/${folder}/${name}`
  return {
    id: `skill:${folder}:${name}`,
    name,
    description,
    providers: ['agent-skills'],
    sourceKind: 'home',
    sourceLabel: '~/.agents/skills',
    rootPath: `/Users/me/${folder}`,
    directoryPath,
    skillFilePath: `${directoryPath}/SKILL.md`,
    installed: true,
    updatedAt: null
  }
}

describe('buildNativeChatPickerItems', () => {
  it('ranks a skill named decomposed (NFD) by macOS in the same tiers as composed names', () => {
    const decomposed = '한글'.normalize('NFD')
    const items = buildNativeChatPickerItems(
      [],
      [skill('한글', 'terminal'), skill('한글도구', 'terminal'), skill(decomposed, 'finder')],
      '한글',
      '/'
    )
    expect(items.map((item) => item.token)).toEqual(['/한글', `/${decomposed}`, '/한글도구'])
  })

  it('prefers an exact decomposed (NFD) name over a longer composed name in a $ list', () => {
    const decomposed = 'café'.normalize('NFD')
    const items = buildNativeChatPickerItems(
      [],
      [skill('café-more', 'terminal', 'café helper'), skill(decomposed, 'finder')],
      'café',
      '$',
      undefined,
      undefined,
      '$'
    )
    expect(preferredNativeChatPickerIndex(items, 'café')).toBe(0)
    expect(items[0]?.token).toBe(`$${decomposed}`)
  })

  it('finds a custom command named decomposed (NFD) by typed composed text', () => {
    const decomposed = '한글'.normalize('NFD')
    const items = buildNativeChatPickerItems([{ name: decomposed }], [], '한글', '/')
    expect(items.map((item) => item.token)).toEqual([`/${decomposed}`])
  })

  it('lists and filters configured MCP servers by name, slug, or mcp prefix', () => {
    const servers = [
      {
        id: 'srv-cf',
        name: 'Cloudflare',
        detail: 'mcp.cloudflare.com/mcp',
        source: 'lany' as const,
        enabledForChat: true,
        status: 'signed-in' as const
      },
      {
        id: 'discovered:cg',
        name: 'Codegraph',
        detail: 'npx codegraph',
        source: 'agent' as const,
        enabledForChat: true,
        agents: ['Claude', 'OpenCode']
      }
    ]
    const all = buildNativeChatPickerItems(
      [{ name: 'mcp', description: 'Manage MCP servers' }],
      [],
      '',
      '/',
      undefined,
      undefined,
      '/',
      undefined,
      servers
    )
    expect(all.map((item) => item.token)).toEqual(['/mcp', '/mcp:cloudflare', '/mcp:codegraph'])

    const byName = buildNativeChatPickerItems(
      [{ name: 'mcp', description: 'Manage MCP servers' }],
      [],
      'cloud',
      '/',
      undefined,
      undefined,
      '/',
      undefined,
      servers
    )
    expect(byName.map((item) => item.token)).toEqual(['/mcp:cloudflare'])

    const byPrefix = buildNativeChatPickerItems(
      [{ name: 'mcp', description: 'Manage MCP servers' }],
      [],
      'mcp:graph',
      '/',
      undefined,
      undefined,
      '/',
      undefined,
      servers
    )
    expect(byPrefix.map((item) => item.token)).toEqual(['/mcp:codegraph'])
  })
})
