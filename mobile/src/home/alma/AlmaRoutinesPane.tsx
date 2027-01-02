import { Activity, ChevronRight, Plus } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlmaGlassSurface } from '../../components/alma/AlmaGlassSurface'
import { MobileEmptyIllustration } from '../../components/feedback/MobileEmptyIllustration'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { MobileHomeAutomationsTab } from '../tabs/MobileHomeAutomationsTab'
import type { MobileHomeData } from '../use-mobile-home-data'

type Props = {
  active: boolean
  scopedData: MobileHomeData
  runningAgentsCount: number
  automationsCanCreate: boolean
  effectiveHostId: string | null
  topInset?: number
  onOpenTasksSheet: () => void
  onOpenAutomations: (hostId: string) => void
  onCreateAutomation: (hostId: string) => void
  onHostChange: (hostId: string | null) => void
}

/**
 * Refined Alma Routines pane matching Today's editorial hierarchy:
 * clean title header, monochrome hairline status card, full-card empty state, frosted create bar.
 */
export function AlmaRoutinesPane({
  active,
  scopedData,
  runningAgentsCount,
  automationsCanCreate,
  effectiveHostId,
  topInset = 0,
  onOpenTasksSheet,
  onOpenAutomations,
  onCreateAutomation,
  onHostChange
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const insets = useSafeAreaInsets()
  const createRoutine =
    automationsCanCreate && effectiveHostId ? () => onCreateAutomation(effectiveHostId) : undefined

  return (
    <View style={styles.root}>
      <View style={[styles.hero, topInset > 0 && { paddingTop: topInset + spacing.sm }]}>
        <View style={styles.heroTop}>
          <Text style={styles.heroTitle}>{t('alma.routines.title', '例行任务')}</Text>
          <Text style={styles.heroSub}>
            {t('alma.routines.leadMuted', '完成后会在对话里第一时间告诉你')}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelection()
            onOpenTasksSheet()
          }}
          style={({ pressed }) => [styles.statusCard, pressed && styles.pressed]}
        >
          <View style={styles.statusIconTile}>
            <Activity
              size={18}
              color={runningAgentsCount > 0 ? colors.accentBlue : colors.textSecondary}
              strokeWidth={1.65}
            />
          </View>
          <View style={styles.statusBody}>
            <View style={styles.statusTitleRow}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: runningAgentsCount > 0 ? colors.accentBlue : colors.agentDone
                  }
                ]}
              />
              <Text style={styles.statusTitle} numberOfLines={1}>
                {runningAgentsCount > 0
                  ? t('alma.routines.runningSummary', '后台有 {{count}} 个任务运行中', {
                      count: runningAgentsCount
                    })
                  : t('alma.routines.idleSummary', '后台运行正常')}
              </Text>
            </View>
            <Text style={styles.statusSub} numberOfLines={1}>
              {runningAgentsCount > 0
                ? t('alma.routines.tapToInspect', '点击查看实时执行进度')
                : t('alma.routines.noRunningTasks', '当前没有在后台运行的任务')}
            </Text>
          </View>
          <View style={styles.recordsPill}>
            <Text style={styles.recordsText}>{t('alma.routines.records', '记录')}</Text>
            <ChevronRight size={13} color={colors.textMuted} strokeWidth={1.7} />
          </View>
        </Pressable>
      </View>

      <View style={styles.body}>
        <MobileHomeAutomationsTab
          active={active}
          hosts={scopedData.sortedHosts}
          connectedHosts={scopedData.connectedHosts}
          hostCatalog={scopedData.sortedHostCatalog}
          hostCatalogLoaded={scopedData.hostCatalogLoaded}
          hostCatalogAuthoritative={scopedData.hostCatalogAuthoritative}
          hostStates={scopedData.hostStates}
          bottomInset={spacing.xxl + 76}
          onOpenAutomations={onOpenAutomations}
          onCreateAutomation={createRoutine}
          onHostChange={onHostChange}
          hideHeader
        />
      </View>

      {createRoutine ? (
        <View style={[styles.createAnchor, { bottom: Math.max(insets.bottom, 12) }]}>
          <AlmaGlassSurface borderRadius={radii.pill} strong style={styles.createGlass}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                triggerSelection()
                createRoutine()
              }}
              style={({ pressed }) => [styles.createRow, pressed && styles.pressed]}
            >
              <View style={styles.createIconBadge}>
                <Plus size={15} color={colors.bgBase} strokeWidth={2.2} />
              </View>
              <Text style={styles.createStrong}>{t('alma.routines.newLabel', '新建例行任务')}</Text>
              <Text style={styles.createHint} numberOfLines={1}>
                {t('alma.routines.orSayShort', '· 或直接在对话里说')}
              </Text>
            </Pressable>
          </AlmaGlassSurface>
        </View>
      ) : null}
    </View>
  )
}

export function AlmaRoutinesEmptyCard({
  title,
  message,
  onCreate
}: {
  title: string
  message: string
  onCreate?: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  return (
    <View style={styles.emptyCard}>
      <MobileEmptyIllustration kind="routines" size={104} />
      <Text style={styles.emptyTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.emptyBody}>{message}</Text>
      {onCreate ? (
        <Pressable
          accessibilityRole="button"
          onPress={onCreate}
          style={({ pressed }) => [styles.emptyCta, pressed && styles.pressed]}
        >
          <Plus size={14} color={colors.textPrimary} strokeWidth={2} />
          <Text style={styles.emptyCtaText}>
            {t('alma.routines.createNow', '创建第一个例行任务')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1 },
  body: { flex: 1 },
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
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 18,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  statusIconTile: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  statusBody: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  statusTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  statusDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: radii.pill,
    flexShrink: 0
  },
  statusTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: -0.15,
    color: colors.textPrimary,
    flexShrink: 1
  },
  statusSub: {
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.textMuted
  },
  recordsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 10,
    paddingRight: 7,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    flexShrink: 0
  },
  recordsText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textSecondary
  },
  createAnchor: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 10
  },
  createGlass: {
    width: '100%'
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  createIconBadge: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceBright,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  createStrong: {
    fontSize: 14.5,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.textPrimary,
    flexShrink: 0
  },
  createHint: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    flex: 1,
    minWidth: 0
  },
  emptyCard: {
    marginTop: spacing.xs,
    paddingVertical: 34,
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
    color: colors.textPrimary,
    textAlign: 'center'
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center'
  },
  emptyCta: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  emptyCtaText: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textPrimary
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
