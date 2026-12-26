import React from 'react'
import { Bell } from 'lucide-react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { appStoreActions } from '@/store/actions'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { preloadSidebarActivityList } from '@/components/activity/sidebar/sidebar-activity-list-preload'

export function LanySidebarRemindersNavButton({
  badgeTarget
}: {
  badgeTarget?: React.Ref<HTMLSpanElement>
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const isZh = locale.toLowerCase().startsWith('zh')
  const sidebarBody = useAppStoreKey('sidebarBody')
  const remindersActive = sidebarBody === 'agents'

  return (
    <button
      type="button"
      data-lany-reminders-nav="true"
      aria-pressed={remindersActive}
      onClick={() => appStoreActions.setSidebarBody(remindersActive ? 'workspaces' : 'agents')}
      onPointerEnter={preloadSidebarActivityList}
      onFocus={preloadSidebarActivityList}
      className={cn(
        'flex h-[32px] w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] font-medium tracking-tight transition-colors',
        remindersActive
          ? 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
          : 'text-worktree-sidebar-foreground hover:bg-worktree-sidebar-foreground/[0.05]'
      )}
    >
      <Bell className="size-[15px] shrink-0" strokeWidth={remindersActive ? 2 : 1.7} />
      <span className="min-w-0 flex-1 truncate">
        {t('auto.components.sidebar.SidebarNav.reminders', isZh ? '提醒' : 'Reminders')}
      </span>
      <span ref={badgeTarget} className="ml-auto flex shrink-0 items-center empty:hidden" />
    </button>
  )
}
