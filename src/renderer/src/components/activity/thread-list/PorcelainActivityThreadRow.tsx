import React, { useMemo } from 'react'
import { Bell, Check, ExternalLink, X } from 'lucide-react'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { BotAvatar } from '@/components/bots/BotAvatar'
import { BotGroupFaces } from '@/components/bots/BotGroupFaces'
import { useBotForWorkspace, useBotGroupForWorkspace } from '@/components/bots/bot-workspace'
import { ProjectChip } from '@/components/repo/project-chip'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useBots } from '@/lib/bot-catalog'
import { cn } from '@/lib/class-names'
import { formatAgentTypeLabel } from '../../../../../shared/agent-status/presentation/agent-type-label'
import { botGroupFaces } from '../../../../../shared/bots/bot-group-face-layout'
import type { ActivityGroupBy } from '../../../../../shared/agent-status/presentation/agents-view-thread-filters'
import { ActivityThreadHoverCard } from '../thread-preview/activity-thread-hover-card'
import {
  activityThreadRowCopy,
  activityThreadRowIdentity,
  activityThreadStatusId
} from '../threads/activity-thread-presentation'
import type { AgentPaneThread } from '../threads/activity-thread-types'
import { EventTime } from './activity-thread-controls'
import type { ActivityThreadClickEvent } from './use-activity-thread-selection'

/** Strip heavy Markdown syntax so sidebar card previews stay calm, uniform plain text. */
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

function RowMiniButton({
  label,
  onClick,
  disabled = false,
  children
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          data-activity-thread-control=""
          type="button"
          disabled={disabled}
          aria-label={label}
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
          onMouseDown={(event) => event.stopPropagation()}
          className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-[5px] text-muted-foreground transition-colors hover:bg-worktree-sidebar-foreground/[0.08] hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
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

export function PorcelainActivityThreadRow({
  thread,
  selected,
  multiSelected,
  onSelect,
  onJump,
  onMarkRead,
  onMarkUnread,
  onClear,
  canJump,
  compactMode,
  disableMarkUnread,
  showJumpAction,
  previewSuppressed = false,
  groupBy
}: {
  thread: AgentPaneThread
  selected: boolean
  multiSelected: boolean
  onSelect: (thread: AgentPaneThread, event: ActivityThreadClickEvent) => void
  onJump: (thread: AgentPaneThread) => void
  onMarkRead: (thread: AgentPaneThread) => void
  onMarkUnread: (thread: AgentPaneThread) => void
  onClear?: (thread: AgentPaneThread) => void
  canJump: boolean
  compactMode: boolean
  disableMarkUnread: boolean
  showJumpAction: boolean
  previewSuppressed?: boolean
  groupBy: ActivityGroupBy
}): React.JSX.Element {
  const t = useTranslate()
  const { taskTitle, statusLine, needsAttention, workspaceLabel } = activityThreadRowCopy(thread, t)
  const { showProject, showWorkspace } = activityThreadRowIdentity(thread, groupBy)
  const status = activityThreadStatusId(thread)
  const showLiveDot = status !== 'done'
  const agentLabel = formatAgentTypeLabel(thread.agentType)
  const preview = useMemo(() => (statusLine ? cleanPreviewText(statusLine) : ''), [statusLine])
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
  const showOriginFooter = !isGenericBotHomeTitle

  const markReadLabel = t(
    'auto.components.activity.ActivityPrototypePage.markThreadRead',
    'Mark thread as read'
  )
  const markUnreadLabel = t(
    'auto.components.activity.ActivityPrototypePage.59b131fbd9',
    'Mark thread unread'
  )
  const clearLabel = t(
    'auto.components.activity.ActivityThreadRow.clearNotification',
    'Clear notification'
  )
  const jumpLabel = t(
    'auto.components.activity.ActivityPrototypePage.4616ea39fd',
    'Jump to workspace'
  )

  return (
    <ActivityThreadHoverCard
      thread={thread}
      onJumpToWorkspace={onJump}
      canJumpToWorkspace={canJump}
      suppressed={previewSuppressed}
    >
      <div
        data-current={selected ? 'true' : undefined}
        data-worktree-card-surface="true"
        data-worktree-card-active={selected ? 'primary' : undefined}
        data-worktree-card-selected={multiSelected || undefined}
        data-lany-reminder-card="true"
        onClick={(event) => onSelect(thread, event)}
        role="listitem"
        aria-label={taskTitle}
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'group relative flex w-full cursor-pointer flex-col gap-1 rounded-[9px] px-2.5 py-2 text-left outline-none select-none transition-[background-color,box-shadow] duration-150 focus-visible:ring-1 focus-visible:ring-ring',
          thread.unread &&
            "before:pointer-events-none before:absolute before:inset-y-2 before:left-[3px] before:w-[2px] before:rounded-full before:bg-[var(--lany-cobalt,#2563eb)] before:content-['']",
          selected
            ? 'bg-background shadow-[0_1px_2px_rgb(15_23_42/0.06),0_0_0_0.5px_var(--border)] dark:bg-card'
            : multiSelected
              ? 'bg-worktree-sidebar-accent/70'
              : 'hover:bg-worktree-sidebar-foreground/[0.045]'
        )}
      >
        {/* Row 1: Single-line title (Bot avatar + name for Bot Home chats) + quiet relative time */}
        <div className="flex min-w-0 items-center gap-1.5">
          {isGenericBotHomeTitle && bot ? (
            <BotAvatar bot={bot} className="size-4 shrink-0" />
          ) : isGenericBotHomeTitle && botGroup && groupFaces ? (
            <BotGroupFaces faces={groupFaces} className="size-4" slot={16} />
          ) : null}
          {showLiveDot ? (
            <span className="inline-flex size-3.5 shrink-0 items-center justify-center">
              <AgentStateDot state={status} size="sm" title={null} unread={thread.unread} />
            </span>
          ) : null}
          <button
            type="button"
            aria-label={displayTitle}
            aria-keyshortcuts="Enter Space"
            onClick={(event) => {
              event.stopPropagation()
              onSelect(thread, event)
            }}
            className={cn(
              'block min-w-0 flex-1 cursor-pointer truncate text-left text-[12.5px] leading-[18px] outline-none focus-visible:ring-1 focus-visible:ring-ring',
              thread.unread ? 'font-semibold text-foreground' : 'font-medium text-foreground/90'
            )}
          >
            {displayTitle}
          </button>

          <div className="relative flex shrink-0 items-center justify-end">
            <EventTime
              timestamp={thread.latestTimestamp}
              compact
              className="whitespace-nowrap text-[11px] font-normal text-muted-foreground/65 transition-opacity duration-150 can-hover:group-hover:opacity-0 group-focus-within:opacity-0"
            />
            <TooltipProvider delayDuration={600} skipDelayDuration={0}>
              <div className="pointer-events-none absolute right-0 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 can-hover:group-hover:pointer-events-auto can-hover:group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                {canJump && showJumpAction ? (
                  <RowMiniButton label={jumpLabel} onClick={() => onJump(thread)}>
                    <ExternalLink className="size-3" />
                  </RowMiniButton>
                ) : null}
                {thread.unread ? (
                  <RowMiniButton label={markReadLabel} onClick={() => onMarkRead(thread)}>
                    <Check className="size-3" />
                  </RowMiniButton>
                ) : (
                  <RowMiniButton
                    label={markUnreadLabel}
                    disabled={disableMarkUnread}
                    onClick={() => onMarkUnread(thread)}
                  >
                    <Bell className="size-3" />
                  </RowMiniButton>
                )}
                {onClear ? (
                  <RowMiniButton label={clearLabel} onClick={() => onClear(thread)}>
                    <X className="size-3" />
                  </RowMiniButton>
                ) : null}
              </div>
            </TooltipProvider>
          </div>
        </div>

        {/* Row 2: Calm 2-line plain-text preview */}
        {preview ? (
          <p
            className={cn(
              'min-w-0 break-words text-[12px] leading-[17px]',
              compactMode ? 'line-clamp-1' : 'line-clamp-2',
              needsAttention ? 'text-status-warning-text' : 'text-muted-foreground'
            )}
          >
            {preview}
          </p>
        ) : null}

        {/* Row 3: Quiet origin footer (shown for Project worktrees & Bot side-chats; omitted on Bot Home chats) */}
        {showOriginFooter ? (
          <div className="flex min-w-0 items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground/75">
            {bot ? (
              <>
                <BotAvatar bot={bot} className="size-3.5 shrink-0" />
                <span className="min-w-0 truncate font-medium text-muted-foreground/90">
                  {bot.name}
                </span>
              </>
            ) : botGroup && groupFaces ? (
              <>
                <BotGroupFaces faces={groupFaces} className="size-3.5" slot={14} />
                <span className="min-w-0 truncate font-medium text-muted-foreground/90">
                  {botGroup.name}
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex shrink-0 opacity-85" title={agentLabel}>
                  <AgentTypeIcon agentType={thread.agentType} size={12} />
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  {showProject && thread.repo ? (
                    <ProjectChip
                      repo={thread.repo}
                      className={showWorkspace ? 'max-w-[calc(100%-3.5rem)]' : 'max-w-full'}
                    />
                  ) : null}
                  {showWorkspace ? (
                    <span className="min-w-0 truncate opacity-80" title={workspaceLabel}>
                      {workspaceLabel}
                    </span>
                  ) : null}
                </span>
              </>
            )}
          </div>
        ) : null}

        {/* Hover-card dwell progress hairline */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2.5 bottom-0 h-px origin-left scale-x-0 rounded-full bg-muted-foreground/40 group-data-[hover-card-resting]:scale-x-100 group-data-[hover-card-resting]:transition-transform group-data-[hover-card-resting]:duration-400 group-data-[hover-card-resting]:ease-linear motion-reduce:hidden"
        />
      </div>
    </ActivityThreadHoverCard>
  )
}
