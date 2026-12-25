import { Fragment, type ComponentType, type JSX } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import {
  isProjectWindow,
  isSingleWorkspaceWindow
} from '@/lib/workspace/ownership/window-ownership-client'
import { useUserManagedRepos } from '@/store/repos/user-managed-repos'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { OptionChoiceSubmenu } from './OptionChoiceSubmenu'
import SidebarRepositoryFilterSection from './SidebarRepositoryFilterSection'
import {
  HidePoppedOutWorkspacesFilterRow,
  WorkspaceFilterOptionRow
} from './workspace-filter-option-row'
import {
  getSidebarHostVisibilityLabel,
  shouldShowHostScopeControls,
  type SidebarHostOption
} from './sidebar-host-options'
import { useSidebarHostScopeOptions } from './use-sidebar-host-scope-options'
import { SidebarHostScopeMenuSection } from './SidebarHostScopeMenuSection'
import { PROJECT_ORDER_OPTIONS, SORT_OPTIONS } from './sidebar-workspace-option-items'
import {
  WorktreeCardLayoutMenuItem,
  WorktreeCardPropertiesMenuItem
} from '../../workspace-card/surface/worktree-card-option-items'
import { WorktreeCardDisplayMenuItem } from '../../workspace-card/surface/worktree-card-display-menu'
import {
  getShownWorkspaceViewSections,
  type WorkspaceViewOptionKey,
  type WorkspaceViewSection
} from '../../../../../../shared/workspace-view/workspace-view-options'
import { useTranslate } from '@/i18n/use-translate'
import { SidebarGroupByToggle } from './SidebarGroupByToggle'
import { HideBotCreatedFilterRow } from '@/components/bots/HideBotCreatedFilterRow'
import {
  WORKTREE_CARD_STYLES,
  isWorktreeCardStyle,
  isWorktreeCardStyleInSettings,
  selectDrawsNewWorktreeCards,
  selectSavedWorktreeCardStyle
} from '@/store/appearance/worktree-card-style'
import { saveWorktreeCardStyle } from '../../workspace-card/template/save-worktree-card-style'
import { useWorktreeCardStyleLabels } from '../../workspace-card/template/use-worktree-card-style-labels'

const getAppStoreState = (): ReturnType<typeof useAppStore.getState> => useAppStore.getState()
const clearProjectFilter = (): void => getAppStoreState().setFilterRepoIds([])

type OptionItemProps = {
  preserveWorkspaceBoardOpen: boolean
  hostOptions: SidebarHostOption[]
}

function CardStyleOption({ preserveWorkspaceBoardOpen }: OptionItemProps): JSX.Element {
  const t = useTranslate()
  const savedStyle = useAppStoreKey('settings', (settings) =>
    selectSavedWorktreeCardStyle(settings)
  )
  const { updateSettings } = getAppStoreState()
  const labels = useWorktreeCardStyleLabels()
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <span className="flex flex-1 items-center justify-between gap-3">
          <span>
            {t('auto.components.settings.ExperimentalPane.worktreeCardStyle.title', 'Card style')}
          </span>
          <span className="text-2xs font-medium text-muted-foreground">{labels[savedStyle]}</span>
        </span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent
        className="w-44"
        data-workspace-board-preserve-open={preserveWorkspaceBoardOpen ? '' : undefined}
      >
        <DropdownMenuRadioGroup
          value={savedStyle}
          onValueChange={(value) => {
            if (isWorktreeCardStyle(value)) {
              saveWorktreeCardStyle(value, 'options_menu', updateSettings)
            }
          }}
        >
          {WORKTREE_CARD_STYLES.map((style) => (
            <DropdownMenuRadioItem key={style} value={style}>
              {labels[style]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

function HostsOptionItem({
  preserveWorkspaceBoardOpen,
  hostOptions
}: OptionItemProps): JSX.Element {
  const t = useTranslate()
  const visibleWorkspaceHostIds = useAppStoreKey('visibleWorkspaceHostIds')
  const { setWorkspaceHostScope, setVisibleWorkspaceHostIds } = getAppStoreState()
  return (
    <SidebarHostScopeMenuSection
      hostVisibilityLabel={getSidebarHostVisibilityLabel(visibleWorkspaceHostIds, hostOptions, t)}
      hostOptions={hostOptions}
      preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
      setWorkspaceHostScope={setWorkspaceHostScope}
      visibleWorkspaceHostIds={visibleWorkspaceHostIds}
      setVisibleWorkspaceHostIds={setVisibleWorkspaceHostIds}
    />
  )
}

function GroupByOptionItem(): JSX.Element {
  const groupBy = useAppStoreKey('groupBy')
  const { setGroupBy } = getAppStoreState()
  return (
    <div className="px-2 pt-0.5 pb-1">
      <SidebarGroupByToggle groupBy={groupBy} setGroupBy={setGroupBy} />
    </div>
  )
}

function SortByOptionItem({ preserveWorkspaceBoardOpen }: OptionItemProps): JSX.Element {
  const t = useTranslate()
  const sortBy = useAppStoreKey('sortBy')
  const { setSortBy } = getAppStoreState()
  return (
    <OptionChoiceSubmenu
      label={t('auto.components.sidebar.SidebarWorkspaceOptionsMenu.7bada3b1ab', 'Sort by')}
      choices={SORT_OPTIONS}
      value={sortBy}
      onChange={setSortBy}
      preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
    />
  )
}

function ProjectOrderOptionItem({ preserveWorkspaceBoardOpen }: OptionItemProps): JSX.Element {
  const t = useTranslate()
  const projectOrderBy = useAppStoreKey('projectOrderBy')
  const { setProjectOrderBy } = getAppStoreState()
  return (
    <OptionChoiceSubmenu
      label={t('auto.components.sidebar.SidebarWorkspaceOptionsMenu.09faabd875', 'Project order')}
      choices={PROJECT_ORDER_OPTIONS}
      value={projectOrderBy}
      onChange={setProjectOrderBy}
      preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
    />
  )
}

/** One desktop control per shared option; a new option fails to compile until it has one. */
const OPTION_ITEMS: Record<WorkspaceViewOptionKey, ComponentType<OptionItemProps>> = {
  hosts: HostsOptionItem,
  projects: SidebarRepositoryFilterSection,
  groupBy: GroupByOptionItem,
  sortBy: SortByOptionItem,
  projectOrderBy: ProjectOrderOptionItem,
  cardLayout: WorktreeCardLayoutMenuItem,
  cardProperties: WorktreeCardPropertiesMenuItem,
  cardDisplay: WorktreeCardDisplayMenuItem,
  hideSleepingWorkspaces: () => <WorkspaceFilterOptionRow optionKey="hideSleepingWorkspaces" />,
  alwaysShowDefaultBranchWorkspace: () => (
    <WorkspaceFilterOptionRow optionKey="alwaysShowDefaultBranchWorkspace" />
  ),
  hideDefaultBranchWorkspace: () => (
    <WorkspaceFilterOptionRow optionKey="hideDefaultBranchWorkspace" />
  ),
  hideAutomationGeneratedWorkspaces: () => (
    <WorkspaceFilterOptionRow optionKey="hideAutomationGeneratedWorkspaces" />
  ),
  hideCliCreatedWorkspaces: () => <WorkspaceFilterOptionRow optionKey="hideCliCreatedWorkspaces" />,
  hideWorkspacesFromOtherDevices: () => (
    <WorkspaceFilterOptionRow optionKey="hideWorkspacesFromOtherDevices" />
  ),
  hideDetachedHeadWorkspaces: () => (
    <WorkspaceFilterOptionRow optionKey="hideDetachedHeadWorkspaces" />
  )
}

/** A section's heading in the projects' options menu; the Bots options menu uses it too. */
export function SectionHeading({ section }: { section: WorkspaceViewSection }): JSX.Element | null {
  const t = useTranslate()
  switch (section) {
    case 'show':
      return (
        <DropdownMenuLabel>
          {t('auto.components.sidebar.SidebarWorkspaceOptionsMenu.selectionSection', 'Selection')}
        </DropdownMenuLabel>
      )
    case 'group':
      return (
        <DropdownMenuLabel>
          {t('auto.components.sidebar.SidebarWorkspaceOptionsMenu.dc0bb670bc', 'Group by')}
        </DropdownMenuLabel>
      )
    case 'arrange':
      return null
    case 'filters':
      return (
        <div className="flex items-center justify-between px-2 py-1">
          <span className="text-[11px] font-semibold text-muted-foreground">
            {t('auto.components.sidebar.SidebarWorkspaceFilterSection.82594419ba', 'Filters')}
          </span>
        </div>
      )
  }
}

const ADVANCED_OPTION_KEYS: ReadonlySet<WorkspaceViewOptionKey> = new Set([
  'projectOrderBy',
  'cardLayout',
  'cardProperties',
  'cardDisplay',
  'alwaysShowDefaultBranchWorkspace',
  'hideDefaultBranchWorkspace',
  'hideAutomationGeneratedWorkspaces',
  'hideCliCreatedWorkspaces',
  'hideWorkspacesFromOtherDevices',
  'hideDetachedHeadWorkspaces'
])

export function WorkspaceOptionsMenuItems({
  preserveWorkspaceBoardOpen = false,
  showClearProjectFilter
}: {
  preserveWorkspaceBoardOpen?: boolean
  showClearProjectFilter: boolean
}): JSX.Element {
  const t = useTranslate()
  const repoCount = useUserManagedRepos().length
  const groupBy = useAppStoreKey('groupBy')
  const showSleepingWorkspaces = useAppStoreKey('showSleepingWorkspaces')
  const hideWorkspacesFromOtherDevices = useAppStoreKey('hideWorkspacesFromOtherDevices')
  const hideDefaultBranchWorkspace = useAppStoreKey('hideDefaultBranchWorkspace')
  const hideAutomationGeneratedWorkspaces = useAppStoreKey('hideAutomationGeneratedWorkspaces')
  const hideCliCreatedWorkspaces = useAppStoreKey('hideCliCreatedWorkspaces')
  const hideDetachedHeadWorkspaces = useAppStoreKey('hideDetachedHeadWorkspaces')
  const hidePoppedOutWorkspaces = useAppStoreKey('hidePoppedOutWorkspaces')
  const newCardStyle = useAppStore(selectDrawsNewWorktreeCards)
  const showCardStyle = useAppStoreKey('settings', (settings) =>
    isWorktreeCardStyleInSettings(settings)
  )
  const runtimeEnvironmentCount = useAppStoreKey(
    'runtimeEnvironments',
    (runtimeEnvironments) => runtimeEnvironments.length
  )
  const runtimeEnvironmentCatalogHydrated = useAppStoreKey('runtimeEnvironmentCatalogHydrated')
  const { hostOptions } = useSidebarHostScopeOptions()
  const projectScoped = isProjectWindow() || isSingleWorkspaceWindow()
  const sections = getShownWorkspaceViewSections({
    groupBy,
    hideSleepingWorkspaces: !showSleepingWorkspaces,
    hideWorkspacesFromOtherDevices,
    newCardStyle,
    hasRemoteHosts: projectScoped ? false : shouldShowHostScopeControls(hostOptions),
    projectCount: projectScoped ? 0 : repoCount,
    mayHaveServerHosts: !runtimeEnvironmentCatalogHydrated || runtimeEnvironmentCount > 0
  })
    .map((entry) =>
      projectScoped
        ? {
            ...entry,
            options: entry.options.filter((option) => option.key !== 'projectOrderBy')
          }
        : entry
    )
    .filter((entry) => entry.options.length > 0)

  const primarySections = sections
    .map((entry) => ({
      ...entry,
      options: entry.options.filter((option) => !ADVANCED_OPTION_KEYS.has(option.key))
    }))
    .filter((entry) => entry.options.length > 0 || entry.section === 'filters')

  const advancedArrangeOptions = sections
    .filter((entry) => entry.section !== 'filters')
    .flatMap((entry) => entry.options.filter((option) => ADVANCED_OPTION_KEYS.has(option.key)))

  const advancedFilterOptions = sections
    .filter((entry) => entry.section === 'filters')
    .flatMap((entry) => entry.options.filter((option) => ADVANCED_OPTION_KEYS.has(option.key)))

  const advancedActiveCount =
    Number(hideDefaultBranchWorkspace) +
    Number(hideAutomationGeneratedWorkspaces) +
    Number(hideCliCreatedWorkspaces) +
    Number(hideDetachedHeadWorkspaces) +
    Number(hideWorkspacesFromOtherDevices) +
    Number(hidePoppedOutWorkspaces)

  const hasAdvancedSection = advancedArrangeOptions.length > 0 || advancedFilterOptions.length > 0

  return (
    <>
      {showClearProjectFilter && (
        <>
          <DropdownMenuItem onSelect={clearProjectFilter}>
            {t(
              'auto.components.sidebar.SidebarWorkspaceOptionsMenu.clearProjectFilter',
              'Clear project filter'
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
        </>
      )}
      {primarySections.map(({ section, options }, index) => (
        <Fragment key={section}>
          {index > 0 && <DropdownMenuSeparator />}
          <SectionHeading section={section} />
          {options.map((option) => {
            const OptionItem = OPTION_ITEMS[option.key]
            return (
              <OptionItem
                key={option.key}
                preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
                hostOptions={hostOptions}
              />
            )
          })}
          {section === 'filters' && <HideBotCreatedFilterRow />}
        </Fragment>
      ))}
      {hasAdvancedSection ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <SlidersHorizontal className="size-3.5 text-muted-foreground" />
              <span className="flex flex-1 items-center justify-between gap-2">
                <span>
                  {t(
                    'auto.components.sidebar.SidebarWorkspaceOptionsMenu.advancedOptions',
                    'More filters & display'
                  )}
                </span>
                {advancedActiveCount > 0 ? (
                  <span className="rounded-full bg-[var(--lany-cobalt-soft,var(--muted))] px-1.5 py-0.5 text-[10px] leading-none font-medium text-[var(--lany-cobalt,var(--foreground))] tabular-nums">
                    {advancedActiveCount}
                  </span>
                ) : null}
              </span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent
              className="w-64 pb-1.5"
              data-workspace-board-preserve-open={preserveWorkspaceBoardOpen ? '' : undefined}
            >
              {advancedArrangeOptions.map((option) => {
                const OptionItem = OPTION_ITEMS[option.key]
                return (
                  <Fragment key={option.key}>
                    {showCardStyle &&
                      (option.key === 'cardLayout' || option.key === 'cardDisplay') && (
                        <CardStyleOption
                          preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
                          hostOptions={hostOptions}
                        />
                      )}
                    <OptionItem
                      preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
                      hostOptions={hostOptions}
                    />
                  </Fragment>
                )
              })}
              {advancedArrangeOptions.length > 0 && <DropdownMenuSeparator />}
              {advancedFilterOptions.map((option) => {
                const OptionItem = OPTION_ITEMS[option.key]
                return (
                  <OptionItem
                    key={option.key}
                    preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
                    hostOptions={hostOptions}
                  />
                )
              })}
              <HidePoppedOutWorkspacesFilterRow />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </>
      ) : null}
    </>
  )
}
