import { Bot, ChevronDown, ChevronLeft, Globe, Monitor, Sparkles, Wifi } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { AlmaGlassCircleButton } from '../../components/alma/AlmaFloatingChrome'
import type { HostCatalogEntry } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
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
import { filterMobileHomeDataByHost } from './alma-active-host-store'
import type { AlmaBotRow } from './use-alma-primary-bot'

export type AlmaListsTab = 'feed' | 'agents' | 'bots' | 'usage'
type HubPillar = 'bots' | 'agents' | 'desktop'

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
  onPairDesktop,
  onOpenSettings,
  onOpenAccounts,
  onNewWorkspace,
  onNewBot,
  onAgentsBarHeightChange,
  onBotsBarHeightChange
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [hostSheetOpen, setHostSheetOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [startSheetOpen, setStartSheetOpen] = useState(false)
  const [fullAgentsMode, setFullAgentsMode] = useState(false)
  const [botsSubView, setBotsSubView] = useState<'recent' | 'all'>('recent')

  const pillar: HubPillar = tab === 'agents' ? 'agents' : tab === 'usage' ? 'desktop' : 'bots'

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
    onSelectTab(next === 'bots' ? 'feed' : next === 'agents' ? 'agents' : 'usage')
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <AlmaGlassCircleButton
            icon={ChevronLeft}
            accessibilityLabel={t('alma.lists.backToPersonal', '返回个人助手')}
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
              { id: 'bots' as const, label: t('alma.lists.pillarBots', '助手'), icon: Bot },
              {
                id: 'agents' as const,
                label: t('alma.lists.pillarAgents', '智能体'),
                icon: Sparkles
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

        {pillar === 'bots' ? (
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
                  { id: 'all' as const, label: t('alma.lists.allBots', '全部 Bots') }
                ] as const
              ).map((item) => {
                const selected = botsSubView === item.id
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      triggerSelection()
                      setBotsSubView(item.id)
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
        ) : null}
      </View>

      <View style={styles.body}>
        <HomeTabPane visible={pillar === 'bots'} spinnerActive={active && pillar === 'bots'}>
          {botsSubView === 'recent' ? (
            <AlmaListsRecentView
              data={scopedData}
              query={searchQuery}
              agentHandlers={agentHandlers}
              onPickBotForChat={onPickBotForChat}
              onOpenBot={onOpenBot}
              onSeeAllAgents={() => selectPillar('agents')}
              onSeeAllBots={() => setBotsSubView('all')}
              onNewWorkspace={onNewWorkspace}
            />
          ) : (
            <MobileHomeBotsTab
              data={scopedData}
              bottomInset={spacing.xl + 72}
              active={active && pillar === 'bots' && botsSubView === 'all'}
              onBarHeightChange={onBotsBarHeightChange}
              onNewBot={onNewBot}
              onOpenBot={onOpenBot}
              hideHeader
            />
          )}
        </HomeTabPane>

        <HomeTabPane visible={pillar === 'agents'} spinnerActive={active && pillar === 'agents'}>
          {fullAgentsMode ? (
            <MobileHomeAgentsTab
              data={scopedData}
              handlers={agentHandlers}
              active={active && pillar === 'agents' && fullAgentsMode}
              onBarHeightChange={onAgentsBarHeightChange}
              onNewWorkspace={onNewWorkspace}
              hideHeader
            />
          ) : (
            <AlmaListsTimeAgentsView
              data={scopedData}
              handlers={agentHandlers}
              query={searchQuery}
              onOpenFullList={() => setFullAgentsMode(true)}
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

      {!(pillar === 'agents' && fullAgentsMode) ? (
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

const stylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1, backgroundColor: colors.groupedPage },
  header: { paddingTop: 6, paddingBottom: 4, backgroundColor: colors.groupedPage, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.lg },
  hostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.pill
  },
  hostDot: { width: 7, height: 7, borderRadius: radii.pill },
  hostName: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
    color: colors.textSecondary,
    flexShrink: 1
  },
  pillarTrack: {
    marginHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  pillarItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: radii.pill
  },
  pillarItemActive: { backgroundColor: colors.bgBase },
  pillarLabel: { fontSize: 14, lineHeight: 18, fontWeight: '500', color: colors.textMuted },
  pillarLabelActive: { color: colors.textPrimary, fontWeight: '700' },
  subTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: spacing.lg,
    paddingTop: 2
  },
  subTabText: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: colors.unpickedTitle },
  subTabTextActive: { color: colors.textPrimary, fontWeight: '700' },
  body: { flex: 1 },
  pressed: { opacity: feedback.pressedOpacity }
}))
