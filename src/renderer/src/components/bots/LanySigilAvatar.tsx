import React, { useId } from 'react'
import { cn } from '@/lib/class-names'
import type { BotMascotId } from '../../../../shared/bot-avatar'
import type { Bot } from '../../../../shared/bot-types'
import {
  botDiscordServers,
  botLarkApps,
  botLinearWorkspaces,
  botSlackApps,
  botTelegramBots
} from '../../../../shared/bot-types'
import type { WorktreeStatus } from '../../../../shared/worktree/row-display/worktree-status-rollup'
import { BotPictureGeneratingVeil } from './BotMascotBitmapTile'
import { PorcelainBotGlyph, type BotCharacterKind } from './PorcelainBotGlyph'

type BotLookStyle = {
  kind: BotCharacterKind
  accent: string
}

const PALETTE: readonly { accent: string }[] = [
  { accent: '#3b82f6' }, // Cobalt
  { accent: '#06b6d4' }, // Cyan
  { accent: '#10b981' }, // Emerald
  { accent: '#8b5cf6' }, // Iris
  { accent: '#f59e0b' }, // Amber
  { accent: '#f43f5e' } // Rose
]

const CHARACTER_KINDS: readonly BotCharacterKind[] = [
  'orbit',
  'layers',
  'compass',
  'star',
  'shield',
  'pulse',
  'prism',
  'rings'
]

const MASCOT_CHARACTER_MAP: Record<BotMascotId, BotLookStyle> = {
  A1: { kind: 'orbit', ...PALETTE[0] },
  B1: { kind: 'layers', ...PALETTE[1] },
  D1: { kind: 'compass', ...PALETTE[2] },
  E1: { kind: 'star', ...PALETTE[3] },
  F1: { kind: 'shield', ...PALETTE[4] },
  G1: { kind: 'pulse', ...PALETTE[5] },
  H1: { kind: 'prism', ...PALETTE[0] },
  H2: { kind: 'rings', ...PALETTE[1] },
  I1: { kind: 'orbit', ...PALETTE[2] },
  J1: { kind: 'layers', ...PALETTE[3] },
  K2: { kind: 'compass', ...PALETTE[4] },
  L2: { kind: 'star', ...PALETTE[0] },
  M1: { kind: 'shield', ...PALETTE[1] },
  N1: { kind: 'pulse', ...PALETTE[2] },
  O1: { kind: 'prism', ...PALETTE[3] },
  P3: { kind: 'rings', ...PALETTE[4] },
  Q1: { kind: 'orbit', ...PALETTE[5] },
  R3: { kind: 'layers', ...PALETTE[0] },
  S2: { kind: 'compass', ...PALETTE[1] },
  T1: { kind: 'star', ...PALETTE[2] }
}

function hashSeed(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0
  }
  return hash
}

function relativeLuminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

function resolveBotLook(
  mascotId?: BotMascotId | null,
  seed?: string,
  customColor?: string | null
): BotLookStyle {
  const base =
    mascotId && mascotId in MASCOT_CHARACTER_MAP
      ? MASCOT_CHARACTER_MAP[mascotId]
      : {
          kind: CHARACTER_KINDS[hashSeed(seed ?? 'lany') % CHARACTER_KINDS.length],
          ...PALETTE[hashSeed(seed ?? 'lany') % PALETTE.length]
        }

  if (customColor && /^#[0-9a-fA-F]{6}$/.test(customColor)) {
    const r = Number.parseInt(customColor.slice(1, 3), 16)
    const g = Number.parseInt(customColor.slice(3, 5), 16)
    const b = Number.parseInt(customColor.slice(5, 7), 16)
    const lum = relativeLuminance(r, g, b)
    const accent = lum > 0.85 || lum < 0.25 ? base.accent : customColor
    return {
      kind: base.kind,
      accent
    }
  }
  return base
}

export function botConnectorTags(
  bot: Pick<
    Bot,
    | 'slack'
    | 'slackApps'
    | 'linear'
    | 'linearWorkspaces'
    | 'github'
    | 'discordServers'
    | 'telegramBots'
    | 'larkApps'
  >
): string[] {
  const tags: string[] = []
  if (botLarkApps(bot).length > 0) {
    tags.push('飞书')
  }
  if (bot.github !== null) {
    tags.push('GitHub')
  }
  if (botTelegramBots(bot).length > 0) {
    tags.push('Telegram')
  }
  if (botLinearWorkspaces(bot).length > 0) {
    tags.push('Linear')
  }
  if (botSlackApps(bot).length > 0) {
    tags.push('Slack')
  }
  if (botDiscordServers(bot).length > 0) {
    tags.push('Discord')
  }
  return tags
}

export type LanySigilAvatarProps = {
  mascotId?: BotMascotId | null
  seed?: string
  color?: string | null
  agent?: string | null
  status?: WorktreeStatus | null
  showEngineBadge?: boolean
  generating?: boolean
  className?: string
  style?: React.CSSProperties
}

/**
 * Tactile Porcelain-Prism Mini-Bot Character Avatars (Lany Agent v8).
 * Harmonizes with every picker color swatch while reading clearly from 22px to 112px.
 */
export function LanySigilAvatar({
  mascotId,
  seed,
  color,
  status,
  generating = false,
  className,
  style
}: LanySigilAvatarProps): React.JSX.Element {
  const uid = useId()
  const { kind, accent } = resolveBotLook(mascotId, seed, color)
  const phaseDelaySec = (hashSeed(`${mascotId ?? ''}:${seed ?? kind}`) % 42) / 10

  return (
    <span
      data-lany-sigil={kind}
      data-lany-bot-character="porcelain-v8"
      data-lany-bot-working={status === 'working' ? 'true' : undefined}
      className={cn(
        'relative inline-flex size-6 shrink-0 items-center justify-center overflow-visible bg-transparent select-none',
        className
      )}
      style={style}
    >
      <PorcelainBotGlyph kind={kind} accent={accent} uid={uid} phaseDelaySec={phaseDelaySec} />
      {generating ? <BotPictureGeneratingVeil /> : null}
    </span>
  )
}
