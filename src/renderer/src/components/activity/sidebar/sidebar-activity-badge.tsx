import { useTranslate } from '@/i18n/use-translate'

export type SidebarActivityCounts = {
  attention: number
  working: number
  unread?: number
}

/** "Needs You: 3" / "Working: 2"; null when nothing is waiting or working, so the bell stays plain. */
export function useSidebarActivitySummary(counts: SidebarActivityCounts): string | null {
  const t = useTranslate()
  if (counts.attention > 0) {
    return `${t('dashboardPopout.bucket.attention', 'Needs You')}: ${counts.attention}`
  }
  if (counts.working > 0) {
    return `${t('dashboardPopout.bucket.working', 'Working')}: ${counts.working}`
  }
  return null
}

/** The bell's dot; the count lives in the tooltip and in this screen-reader text. */
export function SidebarActivityBadge({
  summary
}: {
  summary: string | null
}): React.JSX.Element | null {
  if (!summary) {
    return null
  }
  return (
    <>
      <span className="sr-only">{summary}</span>
      <span
        aria-hidden
        // Ringed in the header's color so it reads as cut out of the bell.
        className="pointer-events-none absolute top-1 right-1 size-1.5 rounded-full bg-activity-bell-dot ring-2 ring-worktree-sidebar"
      />
    </>
  )
}

function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count)
}

/** Porcelain Prism pill/dot badge for the top-level Reminders nav item in clean mode. */
export function SidebarRemindersNavBadge({
  counts,
  summary
}: {
  counts: SidebarActivityCounts
  summary: string | null
}): React.JSX.Element | null {
  const unread = counts.unread ?? 0
  if (counts.attention > 0) {
    return (
      <>
        {summary ? <span className="sr-only">{summary}</span> : null}
        <span
          aria-hidden
          className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[var(--lany-cobalt,#2563eb)] px-1 font-mono text-[10px] font-semibold leading-none text-white tabular-nums"
        >
          {formatBadgeCount(counts.attention)}
        </span>
      </>
    )
  }
  if (counts.working > 0) {
    return (
      <>
        {summary ? <span className="sr-only">{summary}</span> : null}
        <span
          aria-hidden
          className="inline-flex size-1.5 rounded-full bg-[var(--lany-cobalt,#2563eb)] motion-safe:animate-pulse"
        />
      </>
    )
  }
  if (unread > 0) {
    return (
      <span
        aria-hidden
        className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-worktree-sidebar-foreground/[0.08] px-1 font-mono text-[10px] font-medium leading-none text-muted-foreground tabular-nums"
      >
        {formatBadgeCount(unread)}
      </span>
    )
  }
  return null
}
