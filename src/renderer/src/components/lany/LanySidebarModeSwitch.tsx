import React from 'react'
import { cn } from '@/lib/class-names'
import {
  setLanySidebarSegment,
  useLanyPreferences,
  type LanySidebarSegment
} from '@/lib/lany-preferences'

const SEGMENTS: readonly { id: LanySidebarSegment; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'bots', label: '智能体' },
  { id: 'projects', label: '项目' }
]

/**
 * Quiet, borderless view switcher at the top of the sidebar.
 * Lets users dedicate 100% height to Bots or Projects without IDE chrome or boxed tabs.
 */
export const LanySidebarModeSwitch = React.memo(function LanySidebarModeSwitch({
  className
}: {
  className?: string
}): React.JSX.Element {
  const { sidebarSegment } = useLanyPreferences()

  return (
    <div
      role="tablist"
      aria-label="侧边栏视图切换"
      data-lany-sidebar-segment-switch=""
      className={cn('flex items-center gap-1 px-2.5 pb-1.5 pt-0.5', className)}
    >
      {SEGMENTS.map(({ id, label }) => {
        const active = sidebarSegment === id
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            data-lany-segment={id}
            onClick={() => setLanySidebarSegment(id)}
            className={cn(
              'rounded-md px-2 py-1 text-[12px] font-medium transition-colors outline-none focus-visible:ring-1 focus-visible:ring-worktree-sidebar-ring',
              active
                ? 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
                : 'text-worktree-sidebar-foreground/55 hover:bg-worktree-sidebar-foreground/5 hover:text-worktree-sidebar-foreground/85'
            )}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
})
