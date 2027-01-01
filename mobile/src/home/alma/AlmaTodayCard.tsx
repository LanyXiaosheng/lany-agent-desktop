import { ChevronRight, Eye, EyeOff, X } from 'lucide-react-native'
import { memo } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { accessRequestPerson } from '../../../../src/shared/bots/bot-access-request'
import { formatBotItemNumber } from '../../../../src/shared/bots/bot-items'
import type { ActivityEntry } from '../../activity/activity-entries'
import { agentStatusGroup, type AgentListRow } from '../../agents/agent-list-rows'
import { agentListPreview } from '../../agents/agent-list-row-text'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { AgentRelativeTime } from '../../agents/presentation/AgentRelativeTime'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { hostBotsKey } from '../../bots/host-bots-read'
import { itemQuestionLine } from '../../bots/items/MobileBotItemRow'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { SwipeRowActions } from '../../components/list/SwipeRowActions'
import type { HostProfile } from '../../host-catalog/host-profile'
import { useHostDisplay } from '../../host-descriptors/use-host-display'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerMediumImpact, triggerSelection } from '../../platform/haptics/haptics'
import { MobileForkMarkedName } from '../../session/fork/MobileForkMarkedName'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColorScheme, useMobileColors } from '../../theme/use-mobile-color-scheme'
import { areStructurallyEqual } from '../../worktree/catalog/structural-equality'
import { cleanPreviewText } from './alma-lists-recent-model'
import type { ActivityCell } from './alma-today-buckets'
import { almaTodayCardStylesSheet as stylesSheet } from './alma-today-card-styles'
import { AlmaTodaySectionHeading } from './AlmaTodayHeader'

type BotEntry = Extract<ActivityEntry, { kind: 'item' | 'access' }>

export function AlmaTodayCell({
  cell,
  hostById,
  nameDesktop,
  handlers,
  onOpenBotEntry,
  onClearRead
}: {
  cell: ActivityCell
  hostById: ReadonlyMap<string, HostProfile>
  nameDesktop: boolean
  handlers: AgentListRowHandlers
  onOpenBotEntry: (entry: BotEntry) => void
  onClearRead?: () => void
}) {
  if (cell.kind === 'heading') {
    return (
      <AlmaTodaySectionHeading
        section={cell.section}
        count={cell.count}
        first={cell.first}
        onClearRead={onClearRead}
      />
    )
  }
  return (
    <AlmaTodayCard
      entry={cell.entry}
      host={cell.entry.kind === 'agent' ? (hostById.get(cell.entry.row.hostId) ?? null) : null}
      nameDesktop={nameDesktop}
      handlers={handlers}
      onOpenBotEntry={onOpenBotEntry}
    />
  )
}

type ToneSpec = {
  label: string
  bg: string
  fg: string
  dot: string
}

/**
 * Refined standalone conversation & task card for Personal Home → 今日 (Today).
 * Replaces dense Settings-style grouped rows with airy pure-white hairline cards,
 * subtle status pills, clean 2-line preview copy, and compact source chips.
 */
export const AlmaTodayCard = memo(function AlmaTodayCard({
  entry,
  host,
  nameDesktop,
  handlers,
  onOpenBotEntry
}: {
  entry: ActivityEntry
  host: HostProfile | null
  nameDesktop: boolean
  handlers: AgentListRowHandlers
  onOpenBotEntry: (entry: BotEntry) => void
}) {
  if (entry.kind === 'agent') {
    return (
      <AlmaTodayAgentCard
        row={entry.row}
        host={host}
        nameDesktop={nameDesktop}
        handlers={handlers}
      />
    )
  }
  return <AlmaTodayBotCard entry={entry} nameDesktop={nameDesktop} onOpen={onOpenBotEntry} />
}, areStructurallyEqual)

function AlmaTodayBotCard({
  entry,
  nameDesktop,
  onOpen
}: {
  entry: BotEntry
  nameDesktop: boolean
  onOpen: (entry: BotEntry) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const isDark = useMobileColorScheme() === 'dark'
  const t = useMobileTranslation()
  const { bot } = entry

  const isItem = entry.kind === 'item'
  const title = isItem
    ? `${formatBotItemNumber(entry.item.number)} ${entry.item.title}`
    : t('activity.access.title', '{{person}} wants to ask {{bot}}', {
        person: accessRequestPerson(entry.request),
        bot: bot.title
      })
  const detail = isItem
    ? cleanPreviewText(itemQuestionLine(entry.item, t) ?? '')
    : [entry.request.source === 'slack' ? 'Slack' : 'Linear', entry.request.workspaceName]
        .filter(Boolean)
        .join(' · ')
  const place = [bot.title, nameDesktop ? bot.hostLabel : null].filter(Boolean).join(' · ')
  const pillLabel = isItem
    ? t('alma.today.badgeNeedsYou', '待处理')
    : t('alma.today.badgeAccess', '访问请求')
  const ctaLabel = isItem ? t('alma.today.replyCta', '去回答') : t('alma.today.handleCta', '去处理')

  return (
    <View style={styles.cardOuter}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, pillLabel, detail, place].filter(Boolean).join(', ')}
        onPress={() => {
          triggerSelection()
          onOpen(entry)
        }}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={styles.topRow}>
          <View
            style={[
              styles.statusPill,
              { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(217, 119, 6, 0.10)' }
            ]}
          >
            <View style={[styles.statusDot, { backgroundColor: colors.agentQuestion }]} />
            <Text style={[styles.statusPillText, { color: colors.agentQuestionText }]}>
              {pillLabel}
            </Text>
          </View>
          {entry.at > 0 ? <AgentRelativeTime at={entry.at} style={styles.time} /> : null}
        </View>

        <Text style={styles.titleStrong} numberOfLines={2}>
          {title}
        </Text>

        {detail ? (
          <Text style={styles.preview} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}

        <View style={styles.footerRow}>
          <View style={styles.sourceChip}>
            <MobileBotAvatar avatar={mobileBotAvatarSource(bot.bot, bot.computerKey)} size={15} />
            <Text style={styles.sourceText} numberOfLines={1}>
              {place}
            </Text>
          </View>
          <View style={styles.ctaPill}>
            <Text style={styles.ctaText}>{ctaLabel}</Text>
            <ChevronRight size={13} color={colors.textPrimary} strokeWidth={1.75} />
          </View>
        </View>
      </Pressable>
    </View>
  )
}

function AlmaTodayAgentCard({
  row,
  host,
  nameDesktop,
  handlers
}: {
  row: AgentListRow
  host: HostProfile | null
  nameDesktop: boolean
  handlers: AgentListRowHandlers
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const isDark = useMobileColorScheme() === 'dark'
  const t = useMobileTranslation()
  const desktop = useHostDisplay(host).title
  const { agent } = row.entry
  const group = row.stale ? null : agentStatusGroup(row.dotState)
  const preview = cleanPreviewText(agentListPreview(agent, group, row.title))
  const unread = row.unread === true
  const needsYou = group === 'needs-you'

  const tone: ToneSpec | null =
    group === 'needs-you'
      ? {
          label: t('alma.today.badgeNeedsYou', '待处理'),
          bg: isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(217, 119, 6, 0.10)',
          fg: colors.agentQuestionText,
          dot: colors.agentQuestion
        }
      : group === 'failed'
        ? {
            label: t('alma.agents.badgeFailed', '异常'),
            bg: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(220, 38, 38, 0.09)',
            fg: colors.statusRed,
            dot: colors.statusRed
          }
        : group === 'working'
          ? {
              label: t('alma.agents.badgeWorking', '运行中'),
              bg: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(37, 99, 235, 0.09)',
              fg: colors.accentBlue,
              dot: colors.accentBlue
            }
          : null

  const place = [
    row.entry.workspaceName || row.entry.repo,
    row.entry.executionHost?.label,
    nameDesktop ? desktop : null
  ]
    .filter(Boolean)
    .join(' · ')

  const open = () => {
    if (row.offline) {
      Alert.alert(
        t('agents.list.offlineTitle', '{{desktop}} is offline', { desktop }),
        t('agents.list.offlineMessage', 'Reconnect it to open this agent.')
      )
      return
    }
    triggerSelection()
    handlers.onOpen(row)
  }

  const longPress = () => {
    triggerMediumImpact()
    handlers.onLongPress(row)
  }

  return (
    <View style={styles.cardOuter}>
      <View style={styles.swipeClip}>
        <SwipeRowActions
          leading={
            row.unread === undefined || row.offline
              ? undefined
              : {
                  label: unread
                    ? t('agents.swipe.read', 'Read')
                    : t('agents.swipe.unread', 'Unread'),
                  accessibilityLabel: unread
                    ? t('agents.actions.markRead', 'Mark as read')
                    : t('agents.actions.markUnread', 'Mark as unread'),
                  icon: unread ? Eye : EyeOff,
                  background: colors.accentBlue,
                  foreground: colors.onAccent,
                  onPress: () => handlers.onSetRead([row], unread)
                }
          }
          trailing={
            row.clearable && !row.offline
              ? {
                  label: t('agents.swipe.clear', 'Clear'),
                  accessibilityLabel: t('agents.actions.clear', 'Clear from list'),
                  icon: X,
                  background: colors.textMuted,
                  foreground: colors.onAccent,
                  onPress: () => handlers.onClear([row])
                }
              : undefined
          }
        >
          {(guardPress) => (
            <Pressable
              accessibilityRole="button"
              onPress={guardPress(open)}
              onLongPress={longPress}
              delayLongPress={400}
              style={({ pressed }) => [
                styles.card,
                styles.cardInSwipe,
                row.stale && styles.cardStale,
                pressed && styles.cardPressed
              ]}
            >
              {tone ? (
                <View style={styles.topRow}>
                  <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
                    <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
                    <Text style={[styles.statusPillText, { color: tone.fg }]}>{tone.label}</Text>
                  </View>
                  {row.timeAt > 0 ? (
                    <AgentRelativeTime at={row.timeAt} style={styles.time} />
                  ) : null}
                </View>
              ) : null}

              <View style={styles.titleRow}>
                {unread && !tone ? <View style={styles.unreadDot} /> : null}
                <Text
                  style={[styles.title, (unread || needsYou) && styles.titleStrong]}
                  numberOfLines={2}
                >
                  {row.forked ? <MobileForkMarkedName name={row.title} /> : row.title}
                </Text>
                {!tone && row.timeAt > 0 ? (
                  <AgentRelativeTime at={row.timeAt} style={styles.time} />
                ) : null}
              </View>

              {preview ? (
                <Text style={styles.preview} numberOfLines={2}>
                  {preview}
                </Text>
              ) : null}

              <View style={styles.footerRow}>
                <View style={styles.sourceChip}>
                  {row.entry.bot ? (
                    <MobileBotAvatar
                      avatar={mobileBotAvatarSource(
                        row.entry.bot,
                        hostBotsKey(row.hostId, row.entry.executionHost?.id)
                      )}
                      size={15}
                    />
                  ) : agent.agentType ? (
                    <MobileAgentIcon agentId={agent.agentType} size={13} />
                  ) : null}
                  {place ? (
                    <Text style={styles.sourceText} numberOfLines={1}>
                      {place}
                    </Text>
                  ) : null}
                </View>
                {needsYou ? (
                  <View style={styles.ctaPill}>
                    <Text style={styles.ctaText}>{t('alma.today.handleCta', '去处理')}</Text>
                    <ChevronRight size={13} color={colors.textPrimary} strokeWidth={1.75} />
                  </View>
                ) : (
                  <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.6} />
                )}
              </View>
            </Pressable>
          )}
        </SwipeRowActions>
      </View>
    </View>
  )
}
