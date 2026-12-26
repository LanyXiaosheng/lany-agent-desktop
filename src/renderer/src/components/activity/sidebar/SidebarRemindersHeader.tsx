import React from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export type RemindersStatusBucket = 'all' | 'attention' | 'working' | 'done'

export type RemindersBucketCounts = {
  all: number
  attention: number
  working: number
  done: number
}

export function SidebarRemindersHeader({
  counts,
  bucket,
  onBucketChange,
  showSearch,
  onToggleSearch,
  query,
  onQueryChange,
  searchInputRef,
  optionsMenu
}: {
  counts: RemindersBucketCounts
  bucket: RemindersStatusBucket
  onBucketChange: (next: RemindersStatusBucket) => void
  showSearch: boolean
  onToggleSearch: () => void
  query: string
  onQueryChange: (value: string) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
  optionsMenu: React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const isZh = locale.toLowerCase().startsWith('zh')
  const searchLabel = t(
    'auto.components.activity.ActivityPrototypePage.search',
    isZh ? '搜索' : 'Search'
  )

  const pills: readonly {
    id: RemindersStatusBucket
    label: string
    count: number
    accent?: 'attention' | 'working'
  }[] = [
    {
      id: 'all',
      label: t('auto.components.sidebar.SidebarNav.remindersFilterAll', isZh ? '全部' : 'All'),
      count: counts.all
    },
    ...(counts.attention > 0 || bucket === 'attention'
      ? [
          {
            id: 'attention' as const,
            label: t(
              'auto.components.sidebar.SidebarNav.remindersFilterAttention',
              isZh ? '待处理' : 'Needs'
            ),
            count: counts.attention,
            accent: 'attention' as const
          }
        ]
      : []),
    ...(counts.working > 0 || bucket === 'working'
      ? [
          {
            id: 'working' as const,
            label: t(
              'auto.components.sidebar.SidebarNav.remindersFilterWorking',
              isZh ? '进行中' : 'Active'
            ),
            count: counts.working,
            accent: 'working' as const
          }
        ]
      : []),
    {
      id: 'done',
      label: t('auto.components.sidebar.SidebarNav.remindersFilterDone', isZh ? '已完成' : 'Done'),
      count: counts.done
    }
  ]

  return (
    <div className="mt-1.5 flex shrink-0 flex-col border-t border-worktree-sidebar-border/70">
      <div className="flex items-center justify-between gap-1 border-b border-worktree-sidebar-border/60 px-2 py-1.5">
        <div
          role="tablist"
          aria-label={t(
            'auto.components.sidebar.SidebarNav.reminders',
            isZh ? '提醒' : 'Reminders'
          )}
          className="flex min-w-0 flex-1 items-center gap-0.5"
        >
          {pills.map((pill) => {
            const active = bucket === pill.id
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onBucketChange(pill.id)}
                className={cn(
                  'inline-flex h-6 items-center gap-1 rounded-[7px] px-2 text-[11.5px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  active
                    ? 'bg-background text-foreground shadow-[0_1px_2px_rgb(15_23_42/0.06),0_0_0_0.5px_var(--border)] dark:bg-card'
                    : 'text-muted-foreground hover:bg-worktree-sidebar-foreground/[0.045] hover:text-foreground'
                )}
              >
                {pill.accent === 'attention' && pill.count > 0 ? (
                  <span className="size-1.5 shrink-0 rounded-full bg-status-warning" aria-hidden />
                ) : pill.accent === 'working' && pill.count > 0 ? (
                  <span
                    className="size-1.5 shrink-0 rounded-full bg-[var(--lany-cobalt,#2563eb)]"
                    aria-hidden
                  />
                ) : null}
                <span>{pill.label}</span>
                {pill.count > 0 ? (
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground/80">
                    {pill.count}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={searchLabel}
                aria-pressed={showSearch}
                onClick={onToggleSearch}
                className={cn(
                  'flex size-6 items-center justify-center rounded-[6px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  showSearch || query
                    ? 'bg-worktree-sidebar-foreground/[0.08] text-foreground'
                    : 'text-muted-foreground hover:bg-worktree-sidebar-foreground/[0.05] hover:text-foreground'
                )}
              >
                <Search className="size-3.5" strokeWidth={1.75} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={4}>
              {searchLabel}
            </TooltipContent>
          </Tooltip>
          {optionsMenu}
        </div>
      </div>

      {showSearch ? (
        <div className="border-b border-worktree-sidebar-border/60 px-2 py-1.5">
          <div className="flex h-7 items-center gap-1.5 rounded-[8px] border border-transparent bg-worktree-sidebar-foreground/[0.05] px-2 transition-colors focus-within:border-border focus-within:bg-background dark:focus-within:bg-card">
            <Search className="size-3 shrink-0 text-muted-foreground/75" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation()
                  onToggleSearch()
                }
              }}
              placeholder={t(
                'auto.components.sidebar.SidebarNav.remindersSearchPlaceholder',
                isZh ? '搜索最近会话…' : 'Filter recent conversations…'
              )}
              aria-label={searchLabel}
              className="min-w-0 flex-1 bg-transparent text-[12px] text-foreground outline-none placeholder:text-muted-foreground/75"
            />
            {query ? (
              <button
                type="button"
                aria-label={t(
                  'auto.components.sidebar.SidebarRepositoryFilterSection.d3a9c4cea1',
                  isZh ? '清除' : 'Clear'
                )}
                onClick={() => onQueryChange('')}
                className="flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
