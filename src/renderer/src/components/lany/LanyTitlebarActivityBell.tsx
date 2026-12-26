import React, { useMemo, useRef, useState } from 'react'
import { Bell, CheckCheck, Eraser, Search, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { agentListStatusNeedsYou } from '../../../../shared/agent-status/presentation/agent-list-status'
import {
  clearActivityThread,
  isClearableActivityThread
} from '../activity/thread-list/activity-clear-completed'
import { useActivityThreadActionBindings } from '../activity/thread-list/use-activity-thread-action-bindings'
import { activityThreadStatusId } from '../activity/threads/activity-thread-presentation'
import { useAgentPaneThreads } from '../activity/threads/use-agent-pane-threads'
import { getFocusedAgentPaneKeyForWorktree } from '../sidebar/workspace-card/activity/focused-agent-row-highlight'
import { LanyTitlebarActivityPopoverRow } from './LanyTitlebarActivityPopoverRow'

type ActivityPopoverTab = 'all' | 'attention' | 'unread'

function isAttentionThread(
  thread: ReturnType<typeof useAgentPaneThreads>['visibleThreads'][number]
): boolean {
  const status = activityThreadStatusId(thread)
  return agentListStatusNeedsYou(status) || status === 'failed'
}

function isWorkingThread(
  thread: ReturnType<typeof useAgentPaneThreads>['visibleThreads'][number]
): boolean {
  const status = activityThreadStatusId(thread)
  return status === 'working' || status === 'monitoring'
}

/**
 * Option 1 — Porcelain Prism Floating Glass Activity Center anchored to the top-left titlebar 🔔
 * right next to 🔍, keeping the 4-row sidebar untouched while giving recent Bot & Project threads
 * a serene 388px floating inbox.
 */
export function LanyTitlebarActivityBell(): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const isZh = locale.toLowerCase().startsWith('zh')
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<ActivityPopoverTab>('all')
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement | null>(null)
  const showChildAgents = useAppStoreKey('agentsShowChildAgents')
  const selectedPaneKey = useAppStore((s) =>
    open && s.activeWorktreeId ? getFocusedAgentPaneKeyForWorktree(s, s.activeWorktreeId) : null
  )

  const threads = useAgentPaneThreads({
    query: open ? query : '',
    readFilter: 'all',
    groupBy: 'status',
    selectedPaneKey,
    showChildAgents,
    badgeOnly: !open
  })

  const { storeData, effectiveSelectedPaneKey, visibleThreads, markAllReadThreads } = threads

  const {
    markThreadRead,
    markThreadUnread,
    selectThread,
    markAllThreadsRead,
    hasUnreadThreads,
    hasCompletedThreads,
    handleClearCompleted
  } = useActivityThreadActionBindings({
    visibleThreads,
    markAllReadThreads,
    acknowledgeAgents: storeData.acknowledgeAgents,
    unacknowledgeAgents: storeData.unacknowledgeAgents
  })

  const counts = useMemo(() => {
    let attention = 0
    let working = 0
    let unread = 0
    for (const thread of visibleThreads) {
      if (thread.unread) {
        unread += 1
      }
      if (isAttentionThread(thread)) {
        attention += 1
      } else if (isWorkingThread(thread)) {
        working += 1
      }
    }
    return { all: visibleThreads.length, attention, working, unread }
  }, [visibleThreads])

  const filteredThreads = useMemo(() => {
    if (tab === 'attention') {
      return visibleThreads.filter((thread) => isAttentionThread(thread) || isWorkingThread(thread))
    }
    if (tab === 'unread') {
      return visibleThreads.filter((thread) => thread.unread)
    }
    return visibleThreads
  }, [tab, visibleThreads])

  const sections = useMemo(() => {
    const urgent = filteredThreads.filter(
      (thread) => isAttentionThread(thread) || isWorkingThread(thread)
    )
    const recent = filteredThreads.filter(
      (thread) => !isAttentionThread(thread) && !isWorkingThread(thread)
    )
    const list: { key: string; label: string; rows: typeof filteredThreads }[] = []
    if (urgent.length > 0) {
      list.push({
        key: 'urgent',
        label: isZh ? '需要关注' : 'Needs attention',
        rows: urgent
      })
    }
    if (recent.length > 0) {
      list.push({
        key: 'recent',
        label: isZh ? '最近动态' : 'Recent activity',
        rows: recent
      })
    }
    return list
  }, [filteredThreads, isZh])

  const titleLabel = t('appRail.activity', isZh ? '活动中心' : 'Activity')
  const markAllLabel = t(
    'auto.components.activity.ActivityPrototypePage.markAllRead',
    isZh ? '全部标为已读' : 'Mark all as read'
  )
  const clearCompletedLabel = t(
    'auto.components.activity.ActivityPrototypePage.clearCompleted',
    isZh ? '清空已完成' : 'Clear completed'
  )

  const handleOpenChange = (next: boolean): void => {
    setOpen(next)
    if (!next) {
      setQuery('')
      setTab('all')
    }
  }

  const hasDot = counts.attention > 0 || counts.working > 0 || counts.unread > 0
  const dotColor = counts.attention > 0 ? 'bg-status-warning' : 'bg-[var(--lany-cobalt,#2563eb)]'

  const tabs: readonly {
    id: ActivityPopoverTab
    label: string
    count: number
    accentClass?: string
  }[] = [
    { id: 'all', label: isZh ? '全部' : 'All', count: counts.all },
    ...(counts.attention + counts.working > 0 || tab === 'attention'
      ? [
          {
            id: 'attention' as const,
            label: isZh ? '待处理' : 'Active',
            count: counts.attention + counts.working,
            accentClass: 'text-status-warning-text'
          }
        ]
      : []),
    ...(counts.unread > 0 || tab === 'unread'
      ? [
          {
            id: 'unread' as const,
            label: isZh ? '未读' : 'Unread',
            count: counts.unread,
            accentClass: 'text-[var(--lany-cobalt,#2563eb)]'
          }
        ]
      : [])
  ]

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'sidebar-toggle relative',
                open && 'bg-worktree-sidebar-foreground/[0.08] text-foreground'
              )}
              data-lany-titlebar-activity=""
              aria-label={titleLabel}
              aria-expanded={open}
            >
              <Bell size={14} strokeWidth={1.75} />
              {hasDot ? (
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full ring-2 ring-worktree-sidebar',
                    dotColor,
                    counts.working > 0 && counts.attention === 0 && 'motion-safe:animate-pulse'
                  )}
                />
              ) : null}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {counts.attention > 0
            ? `${titleLabel} · ${isZh ? `${counts.attention} 项待处理` : `${counts.attention} need attention`}`
            : counts.working > 0
              ? `${titleLabel} · ${isZh ? `${counts.working} 项运行中` : `${counts.working} working`}`
              : titleLabel}
        </TooltipContent>
      </Tooltip>

      <PopoverContent
        tone="panel"
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={12}
        className="flex max-h-[min(560px,calc(100vh-80px))] w-[388px] max-w-[calc(100vw-24px)] flex-col overflow-hidden"
      >
        {/* Header: Title + Quiet Tabs + Utility Actions */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 px-3.5 pt-3 pb-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="shrink-0 text-[13.5px] font-semibold tracking-[-0.01em] text-foreground">
              {titleLabel}
            </span>
            <div role="tablist" aria-label={titleLabel} className="flex items-center gap-0.5">
              {tabs.map((entry) => {
                const active = tab === entry.id
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(entry.id)}
                    className={cn(
                      'inline-flex h-6 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                      active
                        ? 'bg-accent text-foreground'
                        : 'text-muted-foreground hover:bg-accent/55 hover:text-foreground'
                    )}
                  >
                    <span>{entry.label}</span>
                    {entry.count > 0 ? (
                      <span
                        className={cn(
                          'font-mono text-[10.5px] tabular-nums',
                          entry.accentClass ?? 'opacity-75'
                        )}
                      >
                        {entry.count}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 text-muted-foreground">
            {hasUnreadThreads ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={markAllLabel}
                    onClick={markAllThreadsRead}
                    className="flex size-6 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <CheckCheck className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={4}>
                  {markAllLabel}
                </TooltipContent>
              </Tooltip>
            ) : null}
            {hasCompletedThreads ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={clearCompletedLabel}
                    onClick={handleClearCompleted}
                    className="flex size-6 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <Eraser className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={4}>
                  {clearCompletedLabel}
                </TooltipContent>
              </Tooltip>
            ) : null}
            <button
              type="button"
              aria-label={isZh ? '关闭' : 'Close'}
              onClick={() => handleOpenChange(false)}
              className="flex size-6 cursor-pointer items-center justify-center rounded-[6px] transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Recessed Quiet Search */}
        <div className="shrink-0 px-3 pt-2.5 pb-1.5">
          <div
            data-lany-combobox-shell="true"
            className="flex h-8 items-center gap-2 rounded-[9px] border border-transparent bg-[var(--lany-surface-subtle,var(--muted))] px-2.5 text-muted-foreground transition-colors focus-within:border-border focus-within:bg-background dark:focus-within:bg-card"
          >
            <Search className="size-3.5 shrink-0 opacity-75" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                isZh ? '筛选智能体、项目或对话摘要…' : 'Filter bots, projects, or messages…'
              }
              aria-label={isZh ? '搜索活动' : 'Search activity'}
              className="min-w-0 flex-1 bg-transparent text-[12.5px] text-foreground outline-none placeholder:text-muted-foreground/75"
            />
            {query ? (
              <button
                type="button"
                aria-label={isZh ? '清除' : 'Clear'}
                onClick={() => setQuery('')}
                className="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Unified Spine Scrollable Feed */}
        <div
          role="list"
          aria-label={titleLabel}
          className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-2 pb-2.5"
        >
          {sections.length === 0 ? (
            <div className="py-12 text-center text-[12px] text-muted-foreground/80">
              {isZh ? '暂无匹配的会话动态' : 'No matching conversations'}
            </div>
          ) : (
            sections.map((section) => (
              <div key={section.key} className="mt-2 first:mt-1">
                <div className="flex items-center justify-between px-2.5 pb-1 text-[11.5px] font-medium text-muted-foreground/80">
                  <span>{section.label}</span>
                  <span className="font-mono text-[10.5px] tabular-nums opacity-80">
                    {section.rows.length}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {section.rows.map((thread) => (
                    <LanyTitlebarActivityPopoverRow
                      key={thread.paneKey}
                      thread={thread}
                      selected={thread.paneKey === effectiveSelectedPaneKey}
                      onSelect={(picked) => {
                        selectThread(picked)
                        handleOpenChange(false)
                      }}
                      onMarkRead={markThreadRead}
                      onMarkUnread={markThreadUnread}
                      onClear={isClearableActivityThread(thread) ? clearActivityThread : undefined}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Quiet Footer Hint */}
        <div className="flex shrink-0 items-center justify-between border-t border-border/70 px-3.5 py-2 text-[11px] text-muted-foreground/75">
          <span>{isZh ? '点击会话即切换并收起' : 'Click any session to jump'}</span>
          <span className="font-mono">Esc</span>
        </div>
      </PopoverContent>
    </Popover>
  )
}
