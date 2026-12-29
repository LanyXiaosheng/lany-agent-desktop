import { ChevronLeft, Plus, Settings } from 'lucide-react-native'
import { useMemo } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { AlmaGlassCircleButton } from '../../components/alma/AlmaFloatingChrome'
import type { HostCatalogEntry } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { MobileHomeAgentsTab } from '../tabs/MobileHomeAgentsTab'
import { MobileHomeBotsTab } from '../tabs/MobileHomeBotsTab'
import { MobileHomeFeedTab } from '../tabs/MobileHomeFeedTab'
import { HomeTabPane } from '../tabs/MobileHomeTabBar'
import { MobileHomeUsageTab } from '../tabs/MobileHomeUsageTab'
import type { MobileHomeData } from '../use-mobile-home-data'

export type AlmaListsTab = 'feed' | 'agents' | 'bots' | 'usage'

const LIST_TABS: readonly AlmaListsTab[] = ['feed', 'agents', 'bots', 'usage']

type Props = {
  data: MobileHomeData
  active: boolean
  tab: AlmaListsTab
  visitedTabs: ReadonlySet<AlmaListsTab>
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
 * Alma ThreadsView-inspired unified Lists Hub:
 * Large editorial title switcher (总览 | 智能体 | Bots | 用量) with zero bottom tab bar.
 */
export function AlmaListsHub({
  data,
  active,
  tab,
  visitedTabs,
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
  const t = useMobileTranslation()

  const tabMeta = useMemo(
    () => [
      { id: 'feed' as const, label: t('alma.lists.feed', '总览'), badge: 0 },
      {
        id: 'agents' as const,
        label: t('alma.lists.agents', '智能体'),
        badge: data.agentsNeedingYou.length
      },
      { id: 'bots' as const, label: t('alma.lists.bots', 'Bots'), badge: data.bots.needsYou },
      { id: 'usage' as const, label: t('alma.lists.usage', '用量'), badge: 0 }
    ],
    [data.agentsNeedingYou.length, data.bots.needsYou, t]
  )

  const primaryAction =
    tab === 'bots' && onNewBot
      ? { label: t('bots.section.newBot', '新建智能体'), onPress: onNewBot }
      : (tab === 'agents' || tab === 'feed') && onNewWorkspace
        ? { label: t('home.newWorkspace', '新建工作区'), onPress: onNewWorkspace }
        : null

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <AlmaGlassCircleButton
            icon={ChevronLeft}
            accessibilityLabel={t('alma.lists.backToPersonal', '返回个人助手')}
            onPress={onBack}
          />
          <View style={styles.trailingActions}>
            {primaryAction ? (
              <AlmaGlassCircleButton
                icon={Plus}
                accessibilityLabel={primaryAction.label}
                onPress={primaryAction.onPress}
              />
            ) : null}
            <AlmaGlassCircleButton
              icon={Settings}
              accessibilityLabel={t('common.settings', '设置')}
              onPress={onOpenSettings}
            />
          </View>
        </View>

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
                  data={data}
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
                  data={data}
                  handlers={agentHandlers}
                  active={active && id === tab}
                  onBarHeightChange={onAgentsBarHeightChange}
                  onNewWorkspace={onNewWorkspace}
                  hideHeader
                />
              ) : id === 'bots' ? (
                <MobileHomeBotsTab
                  data={data}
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
                  hosts={data.sortedHosts}
                  connectedHosts={data.connectedHosts}
                  hostCatalog={data.hostCatalog}
                  hostCatalogLoaded={data.hostCatalogLoaded}
                  hostCatalogAuthoritative={data.hostCatalogAuthoritative}
                  hostStates={data.hostStates}
                  accountsByHost={data.accountsByHost}
                  stats={data.stats}
                  bottomInset={spacing.xl}
                  onOpenAccounts={onOpenAccounts}
                  hideHeader
                />
              )}
            </HomeTabPane>
          ) : null
        )}
      </View>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.groupedPage
  },
  header: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
    backgroundColor: colors.groupedPage,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg
  },
  trailingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  editorialBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs
  },
  editorialItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  editorialTitle: {
    fontSize: 25,
    lineHeight: 30,
    fontWeight: '600',
    letterSpacing: -0.6,
    color: colors.unpickedTitle
  },
  editorialTitleActive: {
    fontWeight: '700',
    color: colors.textPrimary
  },
  editorialBadge: {
    minWidth: 18,
    height: 18,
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
