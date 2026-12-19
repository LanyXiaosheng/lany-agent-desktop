import { useAppStoreFields } from '@/store/use-app-store-keys'
import { useTranslate } from '@/i18n/use-translate'
import { useBotForWorkspace } from '@/components/bots/bot-workspace'
import { isBotHomeTab } from '../../../../shared/bots/bot-home-tab'
import type { Tab } from '../../../../shared/workspace-layout/tab-groups/tab-types'

/** `Parent / Child` for the clean-mode header: bot name / chat title, or repo / workspace. */
export function useLanyHeaderBreadcrumb(
  worktreeId: string,
  activeTab: Tab | null | undefined,
  groupTabs: readonly Tab[]
): { parent: string; child: string; homeTabId: string | null } {
  const t = useTranslate()
  const bot = useBotForWorkspace(worktreeId)
  const worktree = useAppStoreFields(['worktreesByRepo'], (state) =>
    Object.values(state.worktreesByRepo)
      .flat()
      .find((entry) => entry.id === worktreeId)
  )
  const repoName = useAppStoreFields(['repos'], (state) =>
    worktree
      ? (state.repos.find((entry) => entry.id === worktree.repoId)?.displayName ?? null)
      : null
  )
  const worktreeName = worktree?.displayName ?? null
  const homeTitle = t('bots.tabs.homeTitle', 'Home')
  const tabTitle = activeTab ? activeTab.customLabel?.trim() || activeTab.label.trim() : ''
  const homeTabId = bot ? (groupTabs.find((tab) => isBotHomeTab(tab, bot))?.id ?? null) : null
  if (bot) {
    return {
      parent: bot.name,
      child: activeTab && isBotHomeTab(activeTab, bot) ? homeTitle : tabTitle || homeTitle,
      homeTabId
    }
  }
  const parent = repoName ?? worktreeName ?? 'Lany Agent'
  const child = worktreeName && worktreeName !== parent ? worktreeName : tabTitle || parent
  return { parent, child, homeTabId }
}
