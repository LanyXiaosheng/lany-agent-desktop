import { Inbox } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { almaTodayHeadingForBucket, type AlmaTodayBucket } from './alma-today-buckets'

const BUCKETS: readonly { id: AlmaTodayBucket; key: string; fallback: string }[] = [
  { id: 'today', key: 'alma.today.bucketToday', fallback: '今天' },
  { id: 'yesterday', key: 'alma.today.bucketYesterday', fallback: '昨天' },
  { id: 'earlier', key: 'alma.today.bucketEarlier', fallback: '更早' }
]

export function AlmaTodayHeader({
  dayBucket,
  onSelectBucket,
  nowMs,
  needsYouCount,
  completedCount,
  unreadCount,
  unreadOnly,
  onToggleUnread
}: {
  dayBucket: AlmaTodayBucket
  onSelectBucket: (next: AlmaTodayBucket) => void
  nowMs: number
  needsYouCount: number
  completedCount: number
  unreadCount: number
  unreadOnly: boolean
  onToggleUnread: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const summary =
    needsYouCount > 0 && completedCount > 0
      ? t('alma.today.summaryBoth', '{{pending}} 项待处理 · {{done}} 条动态', {
          pending: needsYouCount,
          done: completedCount
        })
      : needsYouCount > 0
        ? t('alma.today.summaryPending', '{{count}} 项等待你处理', { count: needsYouCount })
        : completedCount > 0
          ? t('alma.today.completedCount', '{{count}} 条完成动态', { count: completedCount })
          : t('alma.today.allQuiet', '一切就绪，暂无新动态')

  return (
    <View style={styles.hero}>
      <View style={styles.heroTop}>
        <Text style={styles.heroTitle}>{almaTodayHeadingForBucket(dayBucket, nowMs)}</Text>
        <Text style={styles.heroSub}>{summary}</Text>
      </View>
      <View style={styles.filterRow}>
        <View style={styles.bucketPills}>
          {BUCKETS.map((bucket) => {
            const active = dayBucket === bucket.id
            return (
              <Pressable
                key={bucket.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerSelection()
                  onSelectBucket(bucket.id)
                }}
                style={({ pressed }) => [
                  styles.bucketChip,
                  active && styles.bucketChipActive,
                  pressed && styles.pressed
                ]}
              >
                <Text style={[styles.bucketChipText, active && styles.bucketChipTextActive]}>
                  {t(bucket.key, bucket.fallback)}
                </Text>
              </Pressable>
            )
          })}
        </View>
        {unreadCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: unreadOnly }}
            onPress={() => {
              triggerSelection()
              onToggleUnread()
            }}
            style={({ pressed }) => [
              styles.unreadChip,
              unreadOnly && styles.unreadChipActive,
              pressed && styles.pressed
            ]}
          >
            <View style={[styles.unreadDot, unreadOnly && styles.unreadDotActive]} />
            <Text style={[styles.unreadChipText, unreadOnly && styles.unreadChipTextActive]}>
              {`${t('alma.today.unread', '未读')} ${unreadCount}`}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

export function AlmaTodaySectionHeading({
  section,
  count,
  first,
  onClearRead
}: {
  section: 'needs-you' | 'updates'
  count: number
  first: boolean
  onClearRead?: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const isNeedsYou = section === 'needs-you'
  return (
    <View style={[styles.sectionRow, !first && styles.sectionRowSpaced]}>
      <View style={styles.sectionLeft}>
        <Text style={styles.sectionTitle}>
          {isNeedsYou
            ? t('agents.sections.needsYou', '需要你')
            : t('alma.today.updates', '最近动态')}
        </Text>
        <View style={[styles.countPill, isNeedsYou && styles.countPillNeedsYou]}>
          <Text style={[styles.countPillText, isNeedsYou && styles.countPillTextNeedsYou]}>
            {count}
          </Text>
        </View>
      </View>
      {!isNeedsYou && onClearRead ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={onClearRead}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text style={styles.clearLink}>{t('alma.today.clearRead', '清除已读')}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

export function AlmaTodayEmptyCard({
  dayBucket,
  unreadOnly
}: {
  dayBucket: AlmaTodayBucket
  unreadOnly: boolean
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIconTile}>
        <Inbox size={22} color={colors.textMuted} strokeWidth={1.55} />
      </View>
      <Text style={styles.emptyTitle}>
        {unreadOnly
          ? t('alma.today.noUnread', '暂无未读动态')
          : dayBucket === 'today'
            ? t('alma.today.emptyToday', '今天还没有新动态')
            : t('alma.today.emptyPeriod', '这段时间没有动态')}
      </Text>
      <Text style={styles.emptyHint}>
        {unreadOnly
          ? t('alma.today.noUnreadHint', '所有对话和事项都已经看过了')
          : t('alma.today.emptyHint', '需要你确认的事项和刚完成的对话会汇总在这里')}
      </Text>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  hero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: 12
  },
  heroTop: {
    gap: 3
  },
  heroTitle: {
    fontSize: 23,
    lineHeight: 29,
    fontWeight: '700',
    letterSpacing: -0.45,
    color: colors.textPrimary
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  bucketPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  bucketChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'transparent',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent'
  },
  bucketChipActive: {
    backgroundColor: colors.bgBase,
    borderColor: colors.borderSubtle
  },
  bucketChipText: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '500',
    color: colors.textMuted
  },
  bucketChipTextActive: {
    fontWeight: '600',
    color: colors.textPrimary
  },
  unreadChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  unreadChipActive: {
    backgroundColor: colors.surfaceBright,
    borderColor: colors.surfaceBright
  },
  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentBlue
  },
  unreadDotActive: {
    backgroundColor: colors.bgBase
  },
  unreadChipText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums']
  },
  unreadChipTextActive: {
    color: colors.bgBase
  },
  emptyCard: {
    marginTop: spacing.sm,
    paddingVertical: 38,
    paddingHorizontal: spacing.xl,
    borderRadius: 20,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  emptyIconTile: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2
  },
  emptyTitle: {
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.textPrimary
  },
  emptyHint: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    textAlign: 'center'
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: 4,
    paddingBottom: 8
  },
  sectionRowSpaced: {
    paddingTop: 14
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.textSecondary
  },
  countPill: {
    minWidth: 20,
    height: 19,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  countPillNeedsYou: {
    backgroundColor: colors.agentQuestion
  },
  countPillText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums']
  },
  countPillTextNeedsYou: {
    color: colors.onAgentQuestion
  },
  clearLink: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textMuted
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
