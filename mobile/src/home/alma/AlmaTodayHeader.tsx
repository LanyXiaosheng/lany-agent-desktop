import { Inbox } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { MobileSegmentedControl } from '../../components/controls/MobileSegmentedControl'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { almaTodayHeadingForBucket, type AlmaTodayBucket } from './alma-today-buckets'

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
  return (
    <View style={styles.almaHero}>
      <Text style={styles.almaHeroTitle}>{almaTodayHeadingForBucket(dayBucket, nowMs)}</Text>
      <Text style={styles.almaHeroSub}>
        {needsYouCount > 0
          ? t('alma.today.summaryPending', '{{count}} 项等待你处理', { count: needsYouCount })
          : t('alma.today.completedCount', '{{count}} 个完成', { count: completedCount })}
      </Text>
      <View style={styles.almaFilterRow}>
        <MobileSegmentedControl<AlmaTodayBucket>
          segments={[
            { value: 'today', label: t('alma.today.bucketToday', '今天') },
            { value: 'yesterday', label: t('alma.today.bucketYesterday', '昨天') },
            { value: 'earlier', label: t('alma.today.bucketEarlier', '更早') }
          ]}
          selected={dayBucket}
          onSelect={onSelectBucket}
        />
        {unreadCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: unreadOnly }}
            onPress={onToggleUnread}
            style={[styles.unreadChip, unreadOnly && styles.unreadChipActive]}
          >
            <Text style={[styles.unreadChipText, unreadOnly && styles.unreadChipTextActive]}>
              {`${t('alma.today.unread', '未读')} ${unreadCount}`}
            </Text>
          </Pressable>
        ) : null}
      </View>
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
    <View style={styles.almaEmptyCard}>
      <Inbox size={26} color={colors.textMuted} strokeWidth={1.7} />
      <Text style={styles.almaEmptyText}>
        {unreadOnly
          ? t('alma.today.noUnread', '暂无未读动态')
          : dayBucket === 'today'
            ? t('alma.today.emptyToday', '今天还没有新产出')
            : t('alma.today.emptyPeriod', '这几天没有产出')}
      </Text>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  almaHero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: 6
  },
  almaHeroTitle: {
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.textPrimary
  },
  almaHeroSub: {
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.textSecondary
  },
  almaFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6
  },
  unreadChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.sheetGroup
  },
  unreadChipActive: {
    backgroundColor: colors.surfaceBright
  },
  unreadChipText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.textSecondary
  },
  unreadChipTextActive: {
    color: colors.bgBase
  },
  almaEmptyCard: {
    marginTop: spacing.md,
    paddingVertical: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: 22,
    backgroundColor: colors.sheetGroup,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  almaEmptyText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
    color: colors.textSecondary
  }
}))
