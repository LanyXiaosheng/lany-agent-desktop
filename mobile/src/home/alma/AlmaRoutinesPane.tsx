import { Gauge } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { MobileHomeAutomationsTab } from '../tabs/MobileHomeAutomationsTab'
import type { MobileHomeData } from '../use-mobile-home-data'

type Props = {
  active: boolean
  scopedData: MobileHomeData
  runningAgentsCount: number
  automationsCanCreate: boolean
  effectiveHostId: string | null
  onOpenTasksSheet: () => void
  onOpenAutomations: (hostId: string) => void
  onCreateAutomation: (hostId: string) => void
  onHostChange: (hostId: string | null) => void
}

/** Real Alma Image 12 Routines pane: lead copy, live status card, runs + routines list, and New bar. */
export function AlmaRoutinesPane({
  active,
  scopedData,
  runningAgentsCount,
  automationsCanCreate,
  effectiveHostId,
  onOpenTasksSheet,
  onOpenAutomations,
  onCreateAutomation,
  onHostChange
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  return (
    <>
      <View style={styles.editorialHero}>
        <Text style={styles.routinesLead}>
          <Text style={styles.routinesLeadStrong}>
            {t('alma.routines.leadStrong', '例行任务。')}
          </Text>{' '}
          {t('alma.routines.leadMuted', '完成后会在对话里第一时间告诉你。')}
        </Text>
        <View style={styles.routinesSummaryCard}>
          <View style={styles.routinesGaugeTile}>
            <Gauge size={20} color="#ffffff" strokeWidth={2} />
          </View>
          <View style={styles.routinesSummaryBody}>
            <Text style={styles.routinesSummaryTitle}>
              {runningAgentsCount > 0
                ? t('alma.routines.runningSummary', '后台有 {{count}} 个任务运行中', {
                    count: runningAgentsCount
                  })
                : t('alma.routines.idleSummary', '后台运行正常')}
            </Text>
            <Text style={styles.routinesSummarySub}>
              {runningAgentsCount > 0
                ? t('alma.routines.tapToInspect', '点击右上角计时器查看详情')
                : t('alma.routines.noRunningTasks', '后台没有在运行的任务')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onOpenTasksSheet()
            }}
            style={({ pressed }) => [styles.routinesRuleBtn, pressed && styles.pressed]}
          >
            <Text style={styles.routinesRuleText}>{t('alma.routines.records', '记录')}</Text>
          </Pressable>
        </View>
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
          bottomInset={spacing.xxl + 64}
          onOpenAutomations={onOpenAutomations}
          onHostChange={onHostChange}
          hideHeader
        />
      </View>
      {automationsCanCreate && effectiveHostId ? (
        <View style={styles.newRoutineBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onCreateAutomation(effectiveHostId)
            }}
            style={({ pressed }) => [styles.newRoutineCard, pressed && styles.pressed]}
          >
            <Text style={styles.newRoutineStrong}>{t('common.new', '新建')}</Text>
            <Text style={styles.newRoutineHint}>
              {t('alma.routines.orSayInChat', '或直接在对话里告诉我定时计划')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  body: { flex: 1 },
  editorialHero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.md
  },
  routinesLead: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: colors.textSecondary
  },
  routinesLeadStrong: {
    color: colors.textPrimary,
    fontWeight: '700'
  },
  routinesSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: colors.sheetGroup
  },
  routinesGaugeTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#3ea895',
    alignItems: 'center',
    justifyContent: 'center'
  },
  routinesSummaryBody: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  routinesSummaryTitle: {
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '700',
    color: colors.textPrimary
  },
  routinesSummarySub: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.textSecondary
  },
  routinesRuleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill
  },
  routinesRuleText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textPrimary
  },
  newRoutineBar: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.xs
  },
  newRoutineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderRadius: 18,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  newRoutineStrong: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  newRoutineHint: {
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
    flexShrink: 1
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
