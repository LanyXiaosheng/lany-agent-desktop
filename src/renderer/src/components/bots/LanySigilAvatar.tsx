import React from 'react'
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

type SigilKind = 'orbit' | 'layers' | 'compass' | 'star' | 'shield' | 'pulse' | 'prism' | 'rings'

type SigilStyle = {
  kind: SigilKind
  color: string
  bg: string
}

const PALETTE: readonly { color: string; bg: string }[] = [
  { color: '#6366f1', bg: 'rgba(99, 102, 241, 0.11)' }, // Indigo
  { color: '#0ea5e9', bg: 'rgba(14, 165, 233, 0.11)' }, // Sky
  { color: '#10b981', bg: 'rgba(16, 185, 129, 0.11)' }, // Emerald
  { color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.12)' }, // Violet
  { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' }, // Amber
  { color: '#ec4899', bg: 'rgba(236, 72, 153, 0.11)' } // Rose
]

const SIGIL_KINDS: readonly SigilKind[] = [
  'orbit',
  'layers',
  'compass',
  'star',
  'shield',
  'pulse',
  'prism',
  'rings'
]

const MASCOT_SIGIL_MAP: Record<BotMascotId, SigilStyle> = {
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

function resolveSigil(
  mascotId?: BotMascotId | null,
  seed?: string,
  customColor?: string | null
): SigilStyle {
  const base =
    mascotId && mascotId in MASCOT_SIGIL_MAP
      ? MASCOT_SIGIL_MAP[mascotId]
      : {
          kind: SIGIL_KINDS[hashSeed(seed ?? 'lany') % SIGIL_KINDS.length],
          ...PALETTE[hashSeed(seed ?? 'lany') % PALETTE.length]
        }

  if (customColor && /^#[0-9a-fA-F]{6}$/.test(customColor)) {
    const r = Number.parseInt(customColor.slice(1, 3), 16)
    const g = Number.parseInt(customColor.slice(3, 5), 16)
    const b = Number.parseInt(customColor.slice(5, 7), 16)
    return {
      kind: base.kind,
      color: customColor,
      bg: `rgba(${r}, ${g}, ${b}, 0.12)`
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

function SigilGlyph({ kind, color }: { kind: SigilKind; color: string }): React.JSX.Element {
  switch (kind) {
    case 'orbit':
      return (
        <svg viewBox="0 0 32 32" className="size-[58%]" aria-hidden="true">
          <circle
            cx="16"
            cy="16"
            r="10"
            fill={color}
            fillOpacity="0.16"
            stroke={color}
            strokeWidth="1.7"
          />
          <path
            d="M9.5 19.5c2.2 1.8 10.8 1.8 13-3.5"
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="16" cy="14" r="2.6" fill={color} />
        </svg>
      )
    case 'layers':
      return (
        <svg viewBox="0 0 32 32" className="size-[58%]" aria-hidden="true">
          <path
            d="M16 5.5 26 11l-10 5.5L6 11 16 5.5Z"
            fill={color}
            fillOpacity="0.22"
            stroke={color}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="m6 16.5 10 5.5 10-5.5"
            fill="none"
            stroke={color}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="m6 21.5 10 5 10-5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeOpacity="0.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'compass':
      return (
        <svg viewBox="0 0 32 32" className="size-[58%]" aria-hidden="true">
          <polygon
            points="16,4.5 26.5,16 16,27.5 5.5,16"
            fill={color}
            fillOpacity="0.16"
            stroke={color}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <polygon points="16,10.5 21.5,16 16,21.5 10.5,16" fill={color} />
        </svg>
      )
    case 'star':
      return (
        <svg viewBox="0 0 32 32" className="size-[60%]" aria-hidden="true">
          <path
            d="M16 4.5 19.2 12.8 27.5 16 19.2 19.2 16 27.5 12.8 19.2 4.5 16 12.8 12.8Z"
            fill={color}
            fillOpacity="0.22"
            stroke={color}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="2.1" fill={color} />
        </svg>
      )
    case 'shield':
      return (
        <svg viewBox="0 0 32 32" className="size-[58%]" aria-hidden="true">
          <path
            d="M16 4.5 25 8v7.5c0 5.6-3.8 10.2-9 12-5.2-1.8-9-6.4-9-12V8l9-3.5Z"
            fill={color}
            fillOpacity="0.16"
            stroke={color}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="m12.5 16 2.3 2.3 4.8-4.8"
            fill="none"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'pulse':
      return (
        <svg viewBox="0 0 32 32" className="size-[58%]" aria-hidden="true">
          <rect
            x="5.5"
            y="5.5"
            width="21"
            height="21"
            rx="6"
            fill={color}
            fillOpacity="0.15"
            stroke={color}
            strokeWidth="1.65"
          />
          <path
            d="M9.5 16.5h3.5l2-5 2.6 9.5 2-4.5h3"
            fill="none"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'prism':
      return (
        <svg viewBox="0 0 32 32" className="size-[58%]" aria-hidden="true">
          <polygon
            points="16,5 26.5,24 5.5,24"
            fill={color}
            fillOpacity="0.18"
            stroke={color}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <line
            x1="16"
            y1="5"
            x2="16"
            y2="24"
            stroke={color}
            strokeWidth="1.4"
            strokeOpacity="0.6"
          />
        </svg>
      )
    case 'rings':
      return (
        <svg viewBox="0 0 32 32" className="size-[60%]" aria-hidden="true">
          <circle
            cx="13"
            cy="16"
            r="6.8"
            fill={color}
            fillOpacity="0.18"
            stroke={color}
            strokeWidth="1.65"
          />
          <circle cx="19" cy="16" r="6.8" fill="none" stroke={color} strokeWidth="1.65" />
        </svg>
      )
  }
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
 * Dual-tone layered architectural geometric Bot icons (Lany Agent v3).
 * Clean soft translucent backdrop + refined 1.65px vector glyph + solid accent core.
 */
export function LanySigilAvatar({
  mascotId,
  seed,
  color,
  generating = false,
  className,
  style
}: LanySigilAvatarProps): React.JSX.Element {
  const { kind, color: glyphColor, bg } = resolveSigil(mascotId, seed, color)

  return (
    <span
      data-lany-sigil={kind}
      className={cn(
        'relative inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-lg select-none',
        className
      )}
      style={{
        backgroundColor: bg,
        ...style
      }}
    >
      <SigilGlyph kind={kind} color={glyphColor} />
      {generating ? <BotPictureGeneratingVeil /> : null}
    </span>
  )
}
