import {
  Bot,
  ChevronDown,
  ChevronLeft,
  FolderGit2,
  Globe,
  Monitor,
  Wifi
} from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { AlmaGlassCircleButton } from '../../components/alma/AlmaFloatingChrome'
import type { HostCatalogEntry } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { spacing } from '../../theme/mobile-theme'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { almaListsHubStylesSheet } from './alma-lists-hub-styles'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { homeSideChatBots, useStartHomeBotSideChat } from '../bots/use-start-home-bot-side-chat'
import { HomeFeedStartSheet } from '../search/HomeFeedStartSheet'
import { MobileHomeAgentsTab } from '../tabs/MobileHomeAgentsTab'
import { MobileHomeBotsTab } from '../tabs/MobileHomeBotsTab'
import { HomeTabPane } from '../tabs/MobileHomeTabBar'
import { MobileHomeUsageTab } from '../tabs/MobileHomeUsageTab'
import type { MobileHomeData } from '../use-mobile-home-data'
import { AlmaComputerSwitcherSheet } from './AlmaComputerSwitcherSheet'
import { AlmaListsBotStrip } from './AlmaListsBotStrip'
import { AlmaListsFloatingCorners } from './AlmaListsFloatingCorners'
import { AlmaListsRecentView } from './AlmaListsRecentView'
import { AlmaListsTimeAgentsView } from './AlmaListsTimeAgentsView'
import { AlmaListsWorkspacesView } from './AlmaListsWorkspacesView'
import { filterMobileHomeDataByHost } from './alma-active-host-store'
import type { AlmaBotRow } from './use-alma-primary-bot'

export type AlmaListsTab = 'feed' | 'agents' | 'bots' | 'usage'
type HubPillar = 'agents' | 'workspaces' | 'desktop'

type Props = {
  data: MobileHomeData
  active: boolean
  tab: AlmaListsTab
  visitedTabs: ReadonlySet<AlmaListsTab>
  selectedHostId: string | null
  onSelectHostId: (hostId: string | null) => void
  onReconnectHost?: (hostId: string) => void
  primaryBot: AlmaBotRow | null
  botRows: readonly AlmaBotRow[]
  onPickBotForChat: (row: AlmaBotRow) => void
  onSelectTab: (next: AlmaListsTab) => void
  onBack: () => void
  agentHandlers: AgentListRowHandlers
  onOpenBot: (row: HomeBotRow, paneKey?: string) => void
  onOpenHost: (host: HostCatalogEntry) => void
  onOpenHostActions: (host: HostCatalogEntry) => void
  onPairDesktop: () => void
  onPastePairingCode: (code: string) => void
  onOpenTasks: (hostId: string) => void
  onOpenSettings: () => void
  onOpenAccounts: (hostId: string) => void
  onNewWorkspace?: () => void
  onNewBot?: () => void
  feedBarHeight: number
  onFeedBarHeightChange: (height: number) => void
  onAgentsBarHeightChange: (height: number) => void
  onBotsBarHeightChange: (height: number) => void
}

/**
 * Real Alma 00:00 & 00:56 Lists Hub:
 * - Top: `<` glass circle + interactive `● Mac mini ▾ 🌐` computer switcher
 * - Row 2: 3-segment capsule (`助手 | 智能体 | 桌面`)
 * - Bottom: minimal floating corner buttons (`⚙` + `Q` left, `✎` right)
 */
export function AlmaListsHub({
  data,
  active,
  tab,
  selectedHostId,
  onSelectHostId,
  onReconnectHost,
  primaryBot,
  botRows,
  onPickBotForChat,
  onSelectTab,
  onBack,
  agentHandlers,
  onOpenBot,
  onOpenHost,
  onPairDesktop,
  onOpenSettings,
  onOpenAccounts,
  onNewWorkspace,
  onNewBot,
  onAgentsBarHeightChange,
  onBotsBarHeightChange
}: Props) {
  const styles = useThemedStyles(almaListsHubStylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [hostSheetOpen, setHostSheetOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [startSheetOpen, setStartSheetOpen] = useState(false)
  const [fullAgentsMode, setFullAgentsMode] = useState(false)
  const [agentsSubView, setAgentsSubView] = useState<'recent' | 'all'>('recent')
  const [workspaceSubView, setWorkspaceSubView] = useState<'sessions' | 'projects'>('sessions')

  const pillar: HubPillar = tab === 'agents' ? 'workspaces' : tab === 'usage' ? 'desktop' : 'agents'

  const scopedData = useMemo(
    () => filterMobileHomeDataByHost(data, selectedHostId),
    [data, selectedHostId]
  )
  const scopedBotRows = useMemo(
    () => (selectedHostId ? botRows.filter((row) => row.pairedHostId === selectedHostId) : botRows),
    [botRows, selectedHostId]
  )
  const sideChatBots = useMemo(
    () => (active ? homeSideChatBots(scopedData.bots.rows) : []),
    [scopedData.bots.rows, active]
  )
  const startSideChat = useStartHomeBotSideChat(active)

  const selectedHost = selectedHostId
    ? (data.sortedHosts.find((host) => host.id === selectedHostId) ?? null)
    : null
  const displayHost = selectedHost ?? (data.sortedHosts.length === 1 ? data.sortedHosts[0] : null)
  const hostLabel = displayHost
    ? displayHost.name
    : t('alma.hosts.allComputersCount', '全部电脑 ({{count}})', { count: data.sortedHosts.length })
  const hostConnected = displayHost
    ? data.hostStates[displayHost.id] === 'connected'
    : data.connectedHosts.length > 0
  const hostPath = displayHost ? data.hostConnections[displayHost.id]?.path : undefined
  const RouteIcon = hostPath === 'lan' ? Wifi : Globe

  const selectPillar = (next: HubPillar) => {
    triggerSelection()
    setFullAgentsMode(false)
    onSelectTab(next === 'agents' ? 'feed' : next === 'workspaces' ? 'agents' : 'usage')
  }

  const activeHostEntry = useMemo(() => {
    const targetId = displayHost?.id ?? data.sortedHosts[0]?.id ?? null
    if (!targetId) {
      return null
    }
    return data.sortedHostCatalog.find((entry) => entry.id === targetId) ?? null
  }, [data.sortedHostCatalog, data.sortedHosts, displayHost])

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <AlmaGlassCircleButton
            icon={ChevronLeft}
            accessibilityLabel={t('alma.lists.backToPersonal', '返回智能体')}
            onPress={onBack}
          />
          {data.sortedHosts.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('alma.hosts.switchA11y', '切换电脑：{{host}}', {
                host: hostLabel
              })}
              hitSlop={8}
              onPress={() => {
                triggerSelection()
                setHostSheetOpen(true)
              }}
              style={({ pressed }) => [styles.hostButton, pressed && styles.pressed]}
            >
              <View
                style={[
                  styles.hostDot,
                  { backgroundColor: hostConnected ? colors.agentDone : colors.textMuted }
                ]}
              />
              <Text style={styles.hostName} numberOfLines={1}>
                {hostLabel}
              </Text>
              <ChevronDown size={15} color={colors.textMuted} strokeWidth={2} />
              {hostConnected && displayHost ? (
                <RouteIcon size={15} color={colors.textMuted} strokeWidth={1.7} />
              ) : null}
            </Pressable>
          ) : null}
        </View>

        <View style={styles.pillarTrack} accessibilityRole="tablist">
          {(
            [
              { id: 'agents' as const, label: t('alma.lists.pillarAgents', '智能体'), icon: Bot },
              {
                id: 'workspaces' as const,
                label: t('alma.lists.pillarWorkspaces', '工作区'),
                icon: FolderGit2
              },
              {
                id: 'desktop' as const,
                label: t('alma.lists.pillarDesktop', '桌面'),
                icon: Monitor
              }
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const selected = pillar === id
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => selectPillar(id)}
                style={[styles.pillarItem, selected && styles.pillarItemActive]}
              >
                <Icon
                  size={15}
                  color={selected ? colors.textPrimary : colors.textMuted}
                  strokeWidth={2}
                />
                <Text style={[styles.pillarLabel, selected && styles.pillarLabelActive]}>
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {pillar === 'agents' ? (
          <>
            <AlmaListsBotStrip
              botRows={scopedBotRows}
              primaryBotKey={primaryBot?.key ?? null}
              onPickBot={onPickBotForChat}
            />
            <View style={styles.subTabs}>
              {(
                [
                  { id: 'recent' as const, label: t('alma.lists.recent', '最近') },
                  { id: 'all' as const, label: t('alma.lists.allAgents', '全部智能体') }
                ] as const
              ).map((item) => {
                const selected = agentsSubView === item.id
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      triggerSelection()
                      setAgentsSubView(item.id)
                    }}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <Text style={[styles.subTabText, selected && styles.subTabTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </>
        ) : pillar === 'workspaces' && !fullAgentsMode ? (
          <View style={styles.subTabs}>
            {(
              [
                { id: 'sessions' as const, label: t('alma.workspaces.tabSessions', '会话') },
                { id: 'projects' as const, label: t('alma.workspaces.tabProjects', '项目工作区') }
              ] as const
            ).map((item) => {
              const selected = workspaceSubView === item.id
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    triggerSelection()
                    setWorkspaceSubView(item.id)
                  }}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <Text style={[styles.subTabText, selected && styles.subTabTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <HomeTabPane visible={pillar === 'agents'} spinnerActive={active && pillar === 'agents'}>
          {agentsSubView === 'recent' ? (
            <AlmaListsRecentView
              data={scopedData}
              query={searchQuery}
              agentHandlers={agentHandlers}
              onPickBotForChat={onPickBotForChat}
              onOpenBot={onOpenBot}
              onSeeAllAgents={() => selectPillar('workspaces')}
              onSeeAllBots={() => setAgentsSubView('all')}
              onNewWorkspace={onNewWorkspace}
            />
          ) : (
            <MobileHomeBotsTab
              data={scopedData}
              bottomInset={spacing.xl + 72}
              active={active && pillar === 'agents' && agentsSubView === 'all'}
              onBarHeightChange={onBotsBarHeightChange}
              onNewBot={onNewBot}
              onOpenBot={onOpenBot}
              hideHeader
              hideBottomBar
              externalQuery={searchQuery}
            />
          )}
        </HomeTabPane>

        <HomeTabPane
          visible={pillar === 'workspaces'}
          spinnerActive={active && pillar === 'workspaces'}
        >
          {fullAgentsMode ? (
            <MobileHomeAgentsTab
              data={scopedData}
              handlers={agentHandlers}
              active={active && pillar === 'workspaces' && fullAgentsMode}
              onBarHeightChange={onAgentsBarHeightChange}
              onNewWorkspace={onNewWorkspace}
              hideHeader
            />
          ) : workspaceSubView === 'projects' ? (
            <AlmaListsWorkspacesView
              data={scopedData}
              query={searchQuery}
              handlers={agentHandlers}
              onOpenHost={onOpenHost}
              onPairDesktop={onPairDesktop}
              onNewWorkspace={onNewWorkspace}
            />
          ) : (
            <AlmaListsTimeAgentsView
              data={scopedData}
              handlers={agentHandlers}
              query={searchQuery}
              onOpenFullList={() => setFullAgentsMode(true)}
              onNewWorkspace={onNewWorkspace}
              onOpenHostWorkspaces={activeHostEntry ? () => onOpenHost(activeHostEntry) : undefined}
            />
          )}
        </HomeTabPane>

        <HomeTabPane visible={pillar === 'desktop'} spinnerActive={active && pillar === 'desktop'}>
          <MobileHomeUsageTab
            active={active && pillar === 'desktop'}
            hosts={scopedData.sortedHosts}
            connectedHosts={scopedData.connectedHosts}
            hostCatalog={scopedData.sortedHostCatalog}
            hostCatalogLoaded={scopedData.hostCatalogLoaded}
            hostCatalogAuthoritative={scopedData.hostCatalogAuthoritative}
            hostStates={scopedData.hostStates}
            accountsByHost={scopedData.accountsByHost}
            stats={scopedData.stats}
            bottomInset={spacing.xl + 72}
            onOpenAccounts={onOpenAccounts}
            hideHeader
          />
        </HomeTabPane>
      </View>

      {!(pillar === 'workspaces' && fullAgentsMode) ? (
        <AlmaListsFloatingCorners
          searchOpen={searchOpen}
          searchQuery={searchQuery}
          onSearchOpenChange={setSearchOpen}
          onSearchQueryChange={setSearchQuery}
          onOpenSettings={onOpenSettings}
          onPressCompose={() => {
            if (sideChatBots.length > 0 || onNewBot) {
              setStartSheetOpen(true)
            } else {
              onNewWorkspace?.()
            }
          }}
        />
      ) : null}

      <HomeFeedStartSheet
        visible={startSheetOpen}
        onClose={() => setStartSheetOpen(false)}
        bots={sideChatBots}
        onNewWorkspace={onNewWorkspace}
        onNewBot={onNewBot}
        onStartSideChat={startSideChat}
      />

      <AlmaComputerSwitcherSheet
        visible={hostSheetOpen}
        hosts={data.sortedHosts}
        hostStates={data.hostStates}
        hostConnections={data.hostConnections}
        selectedHostId={selectedHostId}
        onSelectHost={onSelectHostId}
        onPairDesktop={onPairDesktop}
        onReconnectHost={onReconnectHost}
        onClose={() => setHostSheetOpen(false)}
      />
    </View>
  )
}
