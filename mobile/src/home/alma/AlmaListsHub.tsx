import { ChevronDown, ChevronLeft, Globe, Settings, Wifi } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { AlmaGlassCircleButton } from '../../components/alma/AlmaFloatingChrome'
import type { HostCatalogEntry } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { MobileHomeAgentsTab } from '../tabs/MobileHomeAgentsTab'
import { MobileHomeBotsTab } from '../tabs/MobileHomeBotsTab'
import { MobileHomeFeedTab } from '../tabs/MobileHomeFeedTab'
import { HomeTabPane } from '../tabs/MobileHomeTabBar'
import { MobileHomeUsageTab } from '../tabs/MobileHomeUsageTab'
import type { MobileHomeData } from '../use-mobile-home-data'
import { AlmaComputerSwitcherSheet } from './AlmaComputerSwitcherSheet'
import { AlmaListsBotStrip } from './AlmaListsBotStrip'
import { filterMobileHomeDataByHost } from './alma-active-host-store'
import type { AlmaBotRow } from './use-alma-primary-bot'

export type AlmaListsTab = 'feed' | 'agents' | 'bots' | 'usage'

const LIST_TABS: readonly AlmaListsTab[] = ['feed', 'agents', 'bots', 'usage']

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
 * Pixel-faithful Alma Threads/Lists Hub:
 * - Top-left `<` glass circle + interactive paired computer switcher (`● Mac mini ▾ 🌐`).
 * - Horizontal scrollable companion avatar strip (filtered to the chosen computer).
 * - Clean editorial tab strip (总览 | 智能体 | Bots | 用量) synced to the chosen computer.
 */
export function AlmaListsHub({
  data,
  active,
  tab,
  visitedTabs,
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
  onOpenHostActions,
  onPairDesktop,
  onPastePairingCode,
  onOpenTasks,
  onOpenSettings,
  onOpenAccounts,
  onNewWorkspace,
  onNewBot,
  feedBarHeight,
  onFeedBarHeightChange,
  onAgentsBarHeightChange,
  onBotsBarHeightChange
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [hostSheetOpen, setHostSheetOpen] = useState(false)

  const scopedData = useMemo(
    () => filterMobileHomeDataByHost(data, selectedHostId),
    [data, selectedHostId]
  )
  const scopedBotRows = useMemo(
    () => (selectedHostId ? botRows.filter((row) => row.pairedHostId === selectedHostId) : botRows),
    [botRows, selectedHostId]
  )

  const tabMeta = useMemo(
    () => [
      { id: 'feed' as const, label: t('alma.lists.feed', '总览'), badge: 0 },
      {
        id: 'agents' as const,
        label: t('alma.lists.agents', '智能体'),
        badge: scopedData.agentsNeedingYou.length
      },
      {
        id: 'bots' as const,
        label: t('alma.lists.bots', 'Bots'),
        badge: scopedData.bots.needsYou
      },
      { id: 'usage' as const, label: t('alma.lists.usage', '用量'), badge: 0 }
    ],
    [scopedData.agentsNeedingYou.length, scopedData.bots.needsYou, t]
  )

  const selectedHost = selectedHostId
    ? (data.sortedHosts.find((host) => host.id === selectedHostId) ?? null)
    : null
  const displayHost = selectedHost ?? (data.sortedHosts.length === 1 ? data.sortedHosts[0] : null)
  const hostLabel = displayHost
    ? displayHost.name
    : t('alma.hosts.allComputersCount', '全部电脑 ({{count}})', {
        count: data.sortedHosts.length
      })
  const hostConnected = displayHost
    ? data.hostStates[displayHost.id] === 'connected'
    : data.connectedHosts.length > 0
  const hostPath = displayHost ? data.hostConnections[displayHost.id]?.path : undefined
  const RouteIcon = hostPath === 'lan' ? Wifi : Globe

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <View style={styles.topRowLeading}>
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
          <AlmaGlassCircleButton
            icon={Settings}
            accessibilityLabel={t('common.settings', '设置')}
            onPress={onOpenSettings}
          />
        </View>

        <AlmaListsBotStrip
          botRows={scopedBotRows}
          primaryBotKey={primaryBot?.key ?? null}
          onPickBot={onPickBotForChat}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.editorialBar}
        >
          {tabMeta.map((item) => {
            const selected = item.id === tab
            return (
              <Pressable
                key={item.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (!selected) {
                    triggerSelection()
                    onSelectTab(item.id)
                  }
                }}
                style={({ pressed }) => [styles.editorialItem, pressed && styles.pressed]}
              >
                <Text
                  style={[styles.editorialTitle, selected && styles.editorialTitleActive]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
                {item.badge > 0 ? (
                  <View style={styles.editorialBadge}>
                    <Text style={styles.editorialBadgeText}>
                      {item.badge > 99 ? '99+' : item.badge}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            )
          })}
        </ScrollView>
      </View>

      <View style={styles.body}>
        {LIST_TABS.map((id) =>
          visitedTabs.has(id) ? (
            <HomeTabPane key={id} visible={id === tab} spinnerActive={active && id === tab}>
              {id === 'feed' ? (
                <MobileHomeFeedTab
                  data={scopedData}
                  bottomInset={spacing.xl}
                  agentHandlers={agentHandlers}
                  onSeeAllAgents={() => onSelectTab('agents')}
                  onOpenBot={onOpenBot}
                  onSeeAllBots={() => onSelectTab('bots')}
                  onOpenHost={onOpenHost}
                  onOpenHostActions={onOpenHostActions}
                  onPairDesktop={onPairDesktop}
                  onPastePairingCode={onPastePairingCode}
                  onOpenTasks={onOpenTasks}
                  onOpenSettings={onOpenSettings}
                  onNewWorkspace={onNewWorkspace}
                  onNewBot={onNewBot}
                  barHeight={feedBarHeight}
                  onBarHeightChange={onFeedBarHeightChange}
                  active={active && id === tab}
                  hideHeader
                />
              ) : id === 'agents' ? (
                <MobileHomeAgentsTab
                  data={scopedData}
                  handlers={agentHandlers}
                  active={active && id === tab}
                  onBarHeightChange={onAgentsBarHeightChange}
                  onNewWorkspace={onNewWorkspace}
                  hideHeader
                />
              ) : id === 'bots' ? (
                <MobileHomeBotsTab
                  data={scopedData}
                  bottomInset={spacing.xl}
                  active={active && id === tab}
                  onBarHeightChange={onBotsBarHeightChange}
                  onNewBot={onNewBot}
                  onOpenBot={onOpenBot}
                  hideHeader
                />
              ) : (
                <MobileHomeUsageTab
                  active={active && id === tab}
                  hosts={scopedData.sortedHosts}
                  connectedHosts={scopedData.connectedHosts}
                  hostCatalog={scopedData.sortedHostCatalog}
                  hostCatalogLoaded={scopedData.hostCatalogLoaded}
                  hostCatalogAuthoritative={scopedData.hostCatalogAuthoritative}
                  hostStates={scopedData.hostStates}
                  accountsByHost={scopedData.accountsByHost}
                  stats={scopedData.stats}
                  bottomInset={spacing.xl}
                  onOpenAccounts={onOpenAccounts}
                  hideHeader
                />
              )}
            </HomeTabPane>
          ) : null
        )}
      </View>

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
  root: {
    flex: 1,
    backgroundColor: colors.groupedPage
  },
  header: {
    paddingTop: 6,
    paddingBottom: spacing.xs,
    backgroundColor: colors.groupedPage
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: spacing.lg
  },
  topRowLeading: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  hostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.pill
  },
  hostDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill
  },
  hostName: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
    color: colors.textSecondary,
    flexShrink: 1
  },
  editorialBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs
  },
  editorialItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  editorialTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '500',
    color: colors.unpickedTitle
  },
  editorialTitleActive: {
    fontWeight: '700',
    color: colors.textPrimary
  },
  editorialBadge: {
    minWidth: 17,
    height: 17,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.agentQuestion,
    alignItems: 'center',
    justifyContent: 'center'
  },
  editorialBadgeText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
    color: colors.onAgentQuestion,
    fontVariant: ['tabular-nums']
  },
  body: {
    flex: 1
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
