import { useEffect, useState } from 'react'
import { Folders } from 'lucide-react'
import { PROJECT_SETTINGS_SECTION_ID } from './settings-navigation-types'
import { useTranslate } from '@/i18n/use-translate'
import { openSystemHttpLink } from '@/lib/browser/navigation/http-link-routing'
import { SetupGuideProgressRing } from '../../setup-guide/SetupGuideProgressRing'
import type { SettingsSetupGuideProgress } from '../setup-guide/settings-setup-guide-progress'

const DOCS_URL = 'https://agent.lanyxiaosheng.com/docs'

export function SettingsSidebarFooter({
  count,
  activeSectionId,
  progress,
  onSelect,
  onPreload,
  navItemClassName
}: {
  count: number
  activeSectionId: string
  progress: SettingsSetupGuideProgress | null
  onSelect: (sectionId: string) => void
  onPreload?: (sectionId: string) => void
  navItemClassName: (active: boolean) => string
}): React.JSX.Element {
  const t = useTranslate()
  const projectsActive = activeSectionId === PROJECT_SETTINGS_SECTION_ID
  const setupActive = activeSectionId === 'setup-guide'
  const version = useAppVersion()
  return (
    <div className="flex shrink-0 flex-col gap-0.5 border-t border-worktree-sidebar-border/75 px-2 py-2">
      <button
        type="button"
        aria-current={projectsActive ? 'page' : undefined}
        data-current={projectsActive ? 'true' : undefined}
        onPointerEnter={() => onPreload?.(PROJECT_SETTINGS_SECTION_ID)}
        onFocus={() => onPreload?.(PROJECT_SETTINGS_SECTION_ID)}
        onClick={() => onSelect(PROJECT_SETTINGS_SECTION_ID)}
        className={navItemClassName(projectsActive)}
      >
        <Folders className="size-[15px] shrink-0 opacity-75" strokeWidth={1.65} />
        <span className="wrap-anywhere">
          {t('settings.breadcrumb.projectSettings', 'Project Settings')}
        </span>
        <span className="ml-auto font-mono text-[11px] tabular-nums text-worktree-sidebar-foreground/55">
          {count}
        </span>
      </button>
      {progress ? (
        <button
          type="button"
          data-current={setupActive ? 'true' : undefined}
          aria-current={setupActive ? 'page' : undefined}
          aria-label={t(
            'auto.components.settings.SettingsSidebar.82db1b7de4',
            'Onboarding checklist, {{value0}} of {{value1}} done. Show setup guide.',
            { value0: progress.doneCount, value1: progress.total }
          )}
          onClick={() => onSelect('setup-guide')}
          className={navItemClassName(setupActive)}
        >
          <SetupGuideProgressRing
            done={progress.doneCount}
            total={progress.total}
            sizeClassName="size-[15px]"
            tooltipLabel={t(
              'auto.components.settings.SettingsSidebar.progressComplete',
              '{{value0}}/{{value1}} complete',
              { value0: progress.doneCount, value1: progress.total }
            )}
          />
          <span className="min-w-0 flex-1 wrap-anywhere text-[13px] leading-5">
            {t('auto.components.settings.SettingsSidebar.6503182299', 'Onboarding checklist')}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-worktree-sidebar-foreground/55">
            {progress.doneCount}/{progress.total}
          </span>
        </button>
      ) : null}
      <div className="mt-1 flex h-7 items-center justify-between border-t border-worktree-sidebar-border/70 px-1 text-[11px] text-worktree-sidebar-foreground/55">
        <span className="truncate font-mono tabular-nums">
          {version ? `Lany Agent ${version}` : 'Lany Agent'}
        </span>
        <button
          type="button"
          onClick={() => void openSystemHttpLink(DOCS_URL)}
          className="rounded px-1.5 py-0.5 outline-none transition-colors hover:bg-worktree-sidebar-accent/70 hover:text-worktree-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-worktree-sidebar-ring"
        >
          {t('menu.help', 'Help')}
        </button>
      </div>
    </div>
  )
}

/** The running app's version, shown in the rail footer. */
function useAppVersion(): string | null {
  const [version, setVersion] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    // Tests and the web shell may build this rail without the desktop updater bridge.
    void window.api?.updater?.getVersion().then((next) => {
      if (!cancelled) {
        setVersion(next)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])
  return version
}
