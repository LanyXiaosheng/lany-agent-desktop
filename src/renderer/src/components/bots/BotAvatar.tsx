import { cn } from '@/lib/class-names'
import { BotAvatarTileFrame } from './BotAvatarTileFrame'
import type { Bot } from '../../../../shared/bot-types'
import { useBotAvatarLook } from './bot-avatar-image'
import type { BotOnHost } from '@/lib/bot-hosts'
import { botFallback } from '../../../../shared/bots/bot-avatar-fallback'
import type { BotMascotId } from '../../../../shared/bot-avatar'
import { parseBotAvatar } from '../../../../shared/bot-avatar'
import type { WorktreeStatus } from '../../../../shared/worktree/row-display/worktree-status-rollup'
import type { BotOutfitArt, BotPictureSize } from './bot-mascot-look'
import { BotPictureGeneratingVeil, OutfitArt } from './BotMascotBitmapTile'
import { useBotPictureGenerating } from './avatar-generation-requests'
import { LanySigilAvatar } from './LanySigilAvatar'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'

type BotAvatarBot = Pick<Bot, 'id' | 'name' | 'avatar' | 'avatarColor' | 'avatarOutfit'> &
  Partial<Pick<Bot, 'agent'>> &
  BotOnHost

function BotMascotAvatar({
  bot,
  id,
  status,
  showEngineBadge,
  className,
  style
}: {
  bot: BotAvatarBot
  id: BotMascotId
  size?: BotPictureSize
  status?: WorktreeStatus | null
  showEngineBadge?: boolean
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  return (
    <LanySigilAvatar
      mascotId={id}
      seed={bot.id || bot.name}
      color={bot.avatarColor}
      agent={bot.agent}
      status={status}
      showEngineBadge={showEngineBadge}
      generating={useBotPictureGenerating(bot)}
      className={cn('size-6 rounded-md', className)}
      style={style}
    />
  )
}

function BotVendorAvatar({
  bot,
  agent,
  size,
  status,
  className,
  style
}: {
  bot: BotAvatarBot
  agent: NonNullable<BotAvatarBot['agent']>
  size?: BotPictureSize
  status?: WorktreeStatus | null
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const iconSize = size === 'large' ? 36 : 16
  return (
    <span
      aria-hidden
      data-lany-vendor-avatar={agent}
      data-lany-bot-working={status === 'working' ? 'true' : undefined}
      style={style}
      className={cn(
        'relative inline-flex size-6 shrink-0 items-center justify-center bg-transparent select-none',
        className
      )}
    >
      <AgentIcon agent={agent} size={iconSize} />
      {useBotPictureGenerating(bot) ? <BotPictureGeneratingVeil /> : null}
    </span>
  )
}

function BotCustomAvatar({
  bot,
  size,
  className,
  style
}: {
  bot: BotAvatarBot
  size?: BotPictureSize
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const look = useBotAvatarLook(bot, size)
  return (
    <BotAvatarTile
      src={look.src}
      outfit={look.outfit}
      fallback={botFallback(bot)}
      className={className}
      style={style}
      generating={useBotPictureGenerating(bot)}
    />
  )
}

/** The bot's picture, else its emoji, else its initial; veiled with a spinner while a new one is being
 *  made for it, from a picker open or closed. */
export function BotAvatar({
  bot,
  size,
  status,
  showEngineBadge = false,
  className,
  style
}: {
  bot: BotAvatarBot
  /** 'large' for a picture over about 48 px, so an outfit draws its large art. */
  size?: BotPictureSize
  status?: WorktreeStatus | null
  showEngineBadge?: boolean
  className?: string
  style?: React.CSSProperties
}): React.JSX.Element {
  const parsed = parseBotAvatar(bot.avatar)
  if (parsed?.kind === 'mascot') {
    return (
      <BotMascotAvatar
        bot={bot}
        id={parsed.id}
        size={size}
        status={status}
        showEngineBadge={showEngineBadge}
        className={className}
        style={style}
      />
    )
  }
  if (!parsed && bot.agent) {
    return (
      <BotVendorAvatar
        bot={bot}
        agent={bot.agent}
        size={size}
        status={status}
        className={className}
        style={style}
      />
    )
  }
  return <BotCustomAvatar bot={bot} size={size} className={className} style={style} />
}

/** A bot on another computer, by the avatar its mail carried: its sigil or emoji, else its initial
 *  (an upload stays on that computer). */
export function CarriedBotAvatar({
  name,
  avatar,
  className
}: {
  name: string
  avatar: string | null
  className?: string
}): React.JSX.Element {
  const parsed = parseBotAvatar(avatar)
  if (parsed?.kind === 'mascot') {
    return (
      <LanySigilAvatar
        mascotId={parsed.id}
        seed={name}
        className={cn('size-6 rounded-md', className)}
      />
    )
  }
  return <BotAvatarTile src={null} fallback={botFallback({ name, avatar })} className={className} />
}

/** The tile itself, for a picture not yet saved to a bot (the New bot dialog); `outfit` draws over it. */
export function BotAvatarTile({
  src,
  fallback,
  outfit,
  className,
  style,
  generating = false
}: {
  src: string | null
  fallback: React.ReactNode
  outfit?: BotOutfitArt | null
  className?: string
  style?: React.CSSProperties
  /** A new picture is being made: a light veil with a spinner, the current face still showing. */
  generating?: boolean
}): React.JSX.Element {
  return (
    <BotAvatarTileFrame src={src} fallback={fallback} className={className} style={style}>
      {src && outfit ? <OutfitArt art={outfit} /> : null}
      {generating ? <BotPictureGeneratingVeil /> : null}
    </BotAvatarTileFrame>
  )
}
