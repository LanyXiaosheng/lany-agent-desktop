import { ChevronRight, FolderGit2 } from 'lucide-react-native'
import { Fragment, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import type { MobileHomeData } from '../use-mobile-home-data'
import {
  buildRecentThreadLists,
  formatRelativeTimeZh,
  type RecentThreadItem
} from './alma-lists-recent-model'
import { AlmaBotsEmptyCard } from './AlmaBotsEmptyCard'
import type { AlmaBotRow } from './use-alma-primary-bot'

type Props = {
  data: MobileHomeData
  query: string
  agentHandlers: AgentListRowHandlers
  onPickBotForChat: (row: AlmaBotRow) => void
  onOpenBot: (row: HomeBotRow, paneKey?: string) => void
  onSeeAllAgents: () => void
  onSeeAllBots: () => void
  onNewBot?: () => void
  onReconnectHost?: (hostId: string) => void
  onNewWorkspace?: () => void
}

/**
 * Real Alma 00:00 minimalist "最近" list for Lists Hub (no redundant bottom search bar).
 */
export function AlmaListsRecentView({
  data,
  query,
  agentHandlers,
  onPickBotForChat,
  onOpenBot,
  onSeeAllAgents,
  onSeeAllBots,
  onNewBot,
  onReconnectHost
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [refreshing, setRefreshing] = useState(false)

  const { attentionItems, recentItems } = useMemo(() => {
    const raw = buildRecentThreadLists(data, (count) =>
      t('alma.lists.itemsWaiting', '{{count}} 个事项待处理', { count })
    )
    const needle = query.trim().toLowerCase()
    if (!needle) {
      return raw
    }
    const matches = (item: RecentThreadItem) =>
      item.title.toLowerCase().includes(needle) || item.subtitle.toLowerCase().includes(needle)
    return {
      attentionItems: raw.attentionItems.filter(matches),
      recentItems: raw.recentItems.filter(matches)
    }
  }, [data, query, t])

  const openItem = (item: RecentThreadItem) => {
    triggerSelection()
    if (item.kind === 'agent') {
      agentHandlers.onOpen(item.row)
    } else if (item.needsYou) {
      onOpenBot(item.row)
    } else {
      onPickBotForChat(item.row)
    }
  }

  const renderRow = (item: RecentThreadItem, index: number) => {
    const time = formatRelativeTimeZh(item.at, data.agentList.now)
    return (
      <Fragment key={item.key}>
        {index > 0 ? <View style={styles.separator} /> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => openItem(item)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.leading}>
            {item.kind === 'bot' ? (
              <MobileBotAvatar
                avatar={mobileBotAvatarSource(item.row.bot, item.row.computerKey)}
                size={30}
              />
            ) : (
              <View
                style={[
                  styles.agentDot,
                  {
                    backgroundColor: item.needsYou
                      ? colors.agentQuestion
                      : item.failed
                        ? colors.statusRed
                        : item.working
                          ? colors.agentWorking
                          : colors.agentDone
                  }
                ]}
              />
            )}
          </View>
          <View style={styles.rowBody}>
            <View style={styles.rowTop}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              {item.kind === 'bot' && item.needsYouCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.needsYouCount}</Text>
                </View>
              ) : time ? (
                <Text style={styles.rowTime}>{time}</Text>
              ) : null}
            </View>
            {item.subtitle ? (
              <View style={styles.rowSubLine}>
                {item.kind === 'agent' && item.row.entry.agent.agentType ? (
                  <MobileAgentIcon agentId={item.row.entry.agent.agentType} size={12} />
                ) : null}
                {item.kind === 'agent' && item.row.entry.workspaceName ? (
                  <View style={styles.wsTag}>
                    <FolderGit2 size={10} color={colors.textMuted} strokeWidth={2} />
                    <Text style={styles.wsTagText} numberOfLines={1}>
                      {item.row.entry.workspaceName}
                    </Text>
                  </View>
                ) : null}
                <Text
                  style={[styles.rowSub, item.needsYou && styles.rowSubAttention]}
                  numberOfLines={1}
                >
                  {item.subtitle}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>
      </Fragment>
    )
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true)
            void data.refreshAgents().finally(() => setRefreshing(false))
          }}
          tintColor={colors.textSecondary}
          colors={[colors.textSecondary]}
        />
      }
    >
      {attentionItems.length === 0 && recentItems.length === 0 && query.trim().length === 0
        ? (() => {
            const offlineHost = data.sortedHosts.find(
              (host) => data.hostStates[host.id] !== 'connected'
            )
            return (
              <AlmaBotsEmptyCard
                offlineHostName={offlineHost?.name ?? null}
                onNewBot={onNewBot}
                onReconnectHost={
                  offlineHost && onReconnectHost ? () => onReconnectHost(offlineHost.id) : undefined
                }
                onBrowseWorkspaces={onSeeAllAgents}
              />
            )
          })()
        : null}

      {attentionItems.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('alma.lists.needsAttention', '需要处理')}</Text>
          <View style={styles.card}>{attentionItems.map(renderRow)}</View>
        </View>
      ) : null}

      {recentItems.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('alma.lists.recentThreads', '最近对话')}</Text>
          <View style={styles.card}>{recentItems.map(renderRow)}</View>
        </View>
      ) : null}

      {data.bots.rows.length > 0 ? (
        <View style={styles.footerLinks}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onSeeAllBots()
            }}
            style={({ pressed }) => [styles.footerRow, pressed && styles.pressed]}
          >
            <Text style={styles.footerText}>
              {t('alma.lists.allAgentsLinkUnified', '查看全部智能体 ({{count}})', {
                count: data.bots.rows.length
              })}
            </Text>
            <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.9} />
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 96,
    gap: spacing.lg
  },
  section: { gap: 8 },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textMuted,
    paddingHorizontal: 4
  },
  card: { backgroundColor: colors.sheetGroup, borderRadius: 20, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13
  },
  leading: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  agentDot: { width: 9, height: 9, borderRadius: radii.pill },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  rowTime: {
    fontSize: 12.5,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  rowSubLine: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  wsTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    maxWidth: 112,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: colors.bgRaised
  },
  wsTagText: { fontSize: 11, lineHeight: 14, color: colors.textMuted, flexShrink: 1 },
  rowSub: { flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  rowSubAttention: { color: colors.agentQuestionText, fontWeight: '500' },
  badge: {
    minWidth: 19,
    height: 19,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.agentQuestion,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
    color: colors.onAgentQuestion,
    fontVariant: ['tabular-nums']
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 58,
    backgroundColor: colors.separator
  },
  footerLinks: { alignItems: 'center', paddingTop: 2 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8
  },
  footerText: { fontSize: 13.5, lineHeight: 18, fontWeight: '500', color: colors.textMuted },
  pressed: { opacity: feedback.pressedOpacity }
}))
