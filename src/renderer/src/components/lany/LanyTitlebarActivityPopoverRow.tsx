import React, { useMemo } from 'react'
import { Bell, Check, X } from 'lucide-react'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { BotAvatar } from '@/components/bots/BotAvatar'
import { BotGroupFaces } from '@/components/bots/BotGroupFaces'
import { useBotForWorkspace, useBotGroupForWorkspace } from '@/components/bots/bot-workspace'
import { RepoIconGlyph } from '@/components/repo/repo-icon'
import { useRepoMarkAppearance, type RepoMarkRepo } from '@/components/repo/RepoMark'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useBots } from '@/lib/bot-catalog'
import { cn } from '@/lib/class-names'
import { formatAgentTypeLabel } from '../../../../shared/agent-status/presentation/agent-type-label'
import { agentListStatusNeedsYou } from '../../../../shared/agent-status/presentation/agent-list-status'
import { botGroupFaces } from '../../../../shared/bots/bot-group-face-layout'
import { EventTime } from '../activity/thread-list/activity-thread-controls'
import {
  activityThreadRowCopy,
  activityThreadStatusId
} from '../activity/threads/activity-thread-presentation'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'

/** Strip heavy Markdown syntax so popover previews read as calm, uniform plain text. */
function cleanPreviewText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[^\n]*\n?|```/g, '').trim())
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}[-*+]\s+/gm, '· ')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/\s+/g, ' ')
    .trim()
}

function ProjectSpineGlyph({ repo }: { repo: RepoMarkRepo }): React.JSX.Element {
  const appearance = useRepoMarkAppearance(repo)
  return (
    <span className="inline-flex size-5 items-center justify-center overflow-hidden rounded-[6px] bg-[var(--lany-surface-subtle,var(--muted))] text-[11px]">
      <RepoIconGlyph
        repoIcon={appearance.icon}
        color={appearance.color}
        className="size-4"
        iconClassName="size-3.5"
      />
    </span>
  )
}

function MiniActionButton({
  label,
  onClick,
  children
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
          className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-[5px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

export function LanyTitlebarActivityPopoverRow({
  thread,
  selected,
  onSelect,
  onMarkRead,
  onMarkUnread,
  onClear
}: {
  thread: AgentPaneThread
  selected: boolean
  onSelect: (thread: AgentPaneThread) => void
  onMarkRead: (thread: AgentPaneThread) => void
  onMarkUnread: (thread: AgentPaneThread) => void
  onClear?: (thread: AgentPaneThread) => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const isZh = locale.toLowerCase().startsWith('zh')
  const { taskTitle, statusLine, workspaceLabel } = activityThreadRowCopy(thread, t)
  const status = activityThreadStatusId(thread)
  const isFailed = status === 'failed'
  const isAttention = agentListStatusNeedsYou(status)
  const isWorking = status === 'working' || status === 'monitoring'
  const agentLabel = formatAgentTypeLabel(thread.agentType)

  const bot = useBotForWorkspace(thread.worktree.id)
  const botGroup = useBotGroupForWorkspace(bot ? null : thread.worktree.id)
  const allBots = useBots(botGroup !== null)
  const groupFaces = useMemo(() => {
    if (!botGroup) {
      return null
    }
    const members = botGroup.members
      .map((entry) => allBots.find((candidate) => candidate.id === entry.botId))
      .filter((member): member is NonNullable<typeof member> => member !== undefined)
    return members.length > 0 ? botGroupFaces(members, (member) => member.id) : null
  }, [allBots, botGroup])

  const isGenericBotHomeTitle =
    (bot !== null || botGroup !== null) &&
    (taskTitle.trim() === '' ||
      taskTitle.trim().toLowerCase() === 'home' ||
      taskTitle.trim() === '主聊天' ||
      taskTitle.trim() === bot?.name ||
      taskTitle.trim() === botGroup?.name)

  const displayTitle = isGenericBotHomeTitle
    ? (bot?.name ?? botGroup?.name ?? taskTitle)
    : taskTitle

  const preview = useMemo(() => {
    const cleaned = statusLine ? cleanPreviewText(statusLine) : ''
    if (isFailed && (!cleaned || cleaned.toLowerCase() === 'failed')) {
      return isZh ? '执行失败，点击查看详情并重试' : 'Execution failed — click to inspect'
    }
    return cleaned
  }, [isFailed, isZh, statusLine])

  const originText = useMemo(() => {
    if (bot) {
      return isGenericBotHomeTitle
        ? `${agentLabel} · ${isZh ? '主聊天' : 'Home'}`
        : `${bot.name} · ${agentLabel}`
    }
    if (botGroup) {
      return isZh ? `${botGroup.name} · 群组` : `${botGroup.name} · Group`
    }
    const parts = [thread.repo?.displayName, workspaceLabel].filter((part): part is string =>
      Boolean(part && part.trim().length > 0)
    )
    return parts.join(' · ') || agentLabel
  }, [
    agentLabel,
    bot,
    botGroup,
    isGenericBotHomeTitle,
    isZh,
    thread.repo?.displayName,
    workspaceLabel
  ])

  const markReadLabel = t(
    'auto.components.activity.ActivityPrototypePage.markThreadRead',
    isZh ? '标为已读' : 'Mark as read'
  )
  const markUnreadLabel = t(
    'auto.components.activity.ActivityPrototypePage.59b131fbd9',
    isZh ? '标为未读' : 'Mark as unread'
  )
  const clearLabel = t(
    'auto.components.activity.ActivityThreadRow.clearNotification',
    isZh ? '清除通知' : 'Clear notification'
  )

  return (
    <div
      role="listitem"
      tabIndex={0}
      aria-label={displayTitle}
      aria-current={selected ? 'true' : undefined}
      onClick={() => onSelect(thread)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(thread)
        }
      }}
      className={cn(
        'group relative flex w-full cursor-pointer items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left outline-none select-none transition-colors focus-visible:ring-1 focus-visible:ring-ring',
        thread.unread &&
          "before:pointer-events-none before:absolute before:inset-y-2.5 before:left-0.5 before:w-[2px] before:rounded-full before:bg-[var(--lany-cobalt,#2563eb)] before:content-['']",
        selected ? 'bg-accent/70' : 'hover:bg-accent/55'
      )}
    >
      {/* Unified 24px Left Avatar Spine — single clean column for Bot, Group & Project */}
      <div className="relative mt-0.5 flex size-6 shrink-0 items-center justify-center">
        {bot ? (
          <BotAvatar bot={bot} className="size-5 shrink-0" />
        ) : botGroup && groupFaces ? (
          <BotGroupFaces faces={groupFaces} className="size-5" slot={20} />
        ) : thread.repo ? (
          <ProjectSpineGlyph repo={thread.repo} />
        ) : (
          <span className="inline-flex size-5 items-center justify-center rounded-[6px] bg-[var(--lany-surface-subtle,var(--muted))]">
            <AgentTypeIcon agentType={thread.agentType} size={13} />
          </span>
        )}
        {isFailed || isAttention || isWorking ? (
          <span
            aria-hidden
            className={cn(
              'pointer-events-none absolute -right-0.5 -bottom-0.5 size-2 rounded-full ring-2 ring-popover',
              isFailed
                ? 'bg-destructive'
                : isAttention
                  ? 'bg-status-warning'
                  : 'bg-[var(--lany-cobalt,#2563eb)] motion-safe:animate-pulse'
            )}
          />
        ) : null}
      </div>

      {/* Unified Right Column */}
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          <div
            className={cn(
              'min-w-0 flex-1 truncate text-[13px] leading-[18px]',
              thread.unread ? 'font-semibold text-foreground' : 'font-medium text-foreground/90'
            )}
          >
            {displayTitle}
          </div>
          <div className="relative flex shrink-0 items-center justify-end">
            <EventTime
              timestamp={thread.latestTimestamp}
              compact
              className="whitespace-nowrap text-[11px] font-normal text-muted-foreground/70 transition-opacity duration-150 can-hover:group-hover:opacity-0 group-focus-within:opacity-0"
            />
            <div className="pointer-events-none absolute right-0 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 can-hover:group-hover:pointer-events-auto can-hover:group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
              {thread.unread ? (
                <MiniActionButton label={markReadLabel} onClick={() => onMarkRead(thread)}>
                  <Check className="size-3" />
                </MiniActionButton>
              ) : (
                <MiniActionButton label={markUnreadLabel} onClick={() => onMarkUnread(thread)}>
                  <Bell className="size-3" />
                </MiniActionButton>
              )}
              {onClear ? (
                <MiniActionButton label={clearLabel} onClick={() => onClear(thread)}>
                  <X className="size-3" />
                </MiniActionButton>
              ) : null}
            </div>
          </div>
        </div>

        {preview ? (
          <p
            className={cn(
              'mt-0.5 line-clamp-2 break-words text-[12px] leading-[17.5px]',
              isFailed
                ? 'text-destructive'
                : isAttention
                  ? 'text-status-warning-text'
                  : 'text-muted-foreground'
            )}
          >
            {preview}
          </p>
        ) : null}

        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground/70">
          {!bot && !botGroup ? (
            <span className="inline-flex shrink-0 opacity-75" title={agentLabel}>
              <AgentTypeIcon agentType={thread.agentType} size={11} />
            </span>
          ) : null}
          <span className="min-w-0 truncate">{originText}</span>
        </div>
      </div>
    </div>
  )
}
