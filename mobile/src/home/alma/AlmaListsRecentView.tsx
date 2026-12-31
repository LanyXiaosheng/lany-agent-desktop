import { ChevronRight, Plus } from 'lucide-react-native'
import { Fragment, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { FeedSearch } from '../search/FeedSearch'
import type { MobileHomeData } from '../use-mobile-home-data'
import {
  buildRecentThreadLists,
  formatRelativeTimeZh,
  type RecentThreadItem
} from './alma-lists-recent-model'
import type { AlmaBotRow } from './use-alma-primary-bot'

type Props = {
  data: MobileHomeData
  active: boolean
  agentHandlers: AgentListRowHandlers
  onPickBotForChat: (row: AlmaBotRow) => void
  onOpenBot: (row: HomeBotRow, paneKey?: string) => void
  onSeeAllAgents: () => void
  onSeeAllBots: () => void
  onNewWorkspace?: () => void
  onNewBot?: () => void
  barHeight: number
  onBarHeightChange: (height: number) => void
}

/**
 * Real Alma Image 9 minimalist "最近" list for Lists Hub:
 * - Zero redundant Bots/Computers cards (Bots live in top avatar strip; Computers in top-left switcher).
 * - Unified grouped threads list ("需要处理" + "最近对话") with clean plain-text previews.
 */
export function AlmaListsRecentView({
  data,
  active,
  agentHandlers,
  onPickBotForChat,
  onOpenBot,
  onSeeAllAgents,
  onSeeAllBots,
  onNewWorkspace,
  onNewBot,
  barHeight,
  onBarHeightChange
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [refreshing, setRefreshing] = useState(false)

  const { attentionItems, recentItems } = useMemo(
    () =>
      buildRecentThreadLists(data, (count) =>
        t('alma.lists.itemsWaiting', '{{count}} 个事项待处理', { count })
      ),
    [data, t]
  )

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
              <Text
                style={[styles.rowSub, item.needsYou && styles.rowSubAttention]}
                numberOfLines={1}
              >
                {item.subtitle}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Fragment>
    )
  }

  const refresh = () => {
    setRefreshing(true)
    void data.refreshAgents().finally(() => setRefreshing(false))
  }

  return (
    <FeedSearch
      data={data}
      active={active}
      onOpenBot={onOpenBot}
      agentHandlers={agentHandlers}
      onNewWorkspace={onNewWorkspace}
      onNewBot={onNewBot}
      barHeight={barHeight}
      onBarHeightChange={onBarHeightChange}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: barHeight + 28 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.textSecondary}
            colors={[colors.textSecondary]}
          />
        }
      >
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

        <View style={styles.footerLinks}>
          {onNewWorkspace ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                triggerSelection()
                onNewWorkspace()
              }}
              style={({ pressed }) => [styles.footerRow, pressed && styles.pressed]}
            >
              <Plus size={16} color={colors.textSecondary} strokeWidth={2} />
              <Text style={styles.footerText}>{t('alma.lists.newWorkspace', '新建项目对话…')}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onSeeAllAgents()
            }}
            style={({ pressed }) => [styles.footerRow, pressed && styles.pressed]}
          >
            <Text style={styles.footerText}>
              {t('alma.lists.allAgentsLink', '全部智能体 ({{count}})', {
                count: data.activeAgents.length
              })}
            </Text>
            <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.8} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onSeeAllBots()
            }}
            style={({ pressed }) => [styles.footerRow, pressed && styles.pressed]}
          >
            <Text style={styles.footerText}>
              {t('alma.lists.allBotsLink', '全部 Bots ({{count}})', {
                count: data.bots.rows.length
              })}
            </Text>
            <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.8} />
          </Pressable>
        </View>
      </ScrollView>
    </FeedSearch>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.lg },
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
  rowSub: { fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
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
  footerLinks: { paddingHorizontal: 6, gap: 4 },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10 },
  footerText: { fontSize: 14.5, lineHeight: 19, color: colors.textSecondary },
  pressed: { opacity: feedback.pressedOpacity }
}))
