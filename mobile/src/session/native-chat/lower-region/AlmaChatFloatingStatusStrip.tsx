import { ChevronRight, Hexagon } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import type { WorkerDockEntry } from '../../../../../src/shared/orchestration/dock/worker-dock'
import type { NativeChatLiveTurnIndicator } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-status'
import { AlmaGlassSurface } from '../../../components/alma/AlmaGlassSurface'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { triggerSelection } from '../../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'

type Props = {
  agentWorking?: boolean
  turnIndicator?: NativeChatLiveTurnIndicator | null
  workerDock?: readonly WorkerDockEntry[]
}

const LIVE_STATES = new Set<WorkerDockEntry['state']>([
  'starting',
  'running',
  'waiting',
  'saving',
  'stopping',
  'needs-you'
])

/**
 * Real Alma Image 7 floating frosted status capsules stacked above the blurred composer:
 * 1) Active turn / squad status pill (`⬡ status · activity >`)
 * 2) Parallel workers / threads pill (`••• N 条线程 · summary >`)
 */
export function AlmaChatFloatingStatusStrip({ agentWorking, turnIndicator, workerDock }: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [workersExpanded, setWorkersExpanded] = useState(false)

  const liveWorkers = useMemo(
    () => (workerDock ?? []).filter((entry) => LIVE_STATES.has(entry.state)),
    [workerDock]
  )
  const shownWorkers = liveWorkers.length > 0 ? liveWorkers : (workerDock ?? []).slice(0, 4)

  const activityLine = useMemo(() => {
    if (turnIndicator?.stopping) {
      return t('alma.chat.stopping', '正在停止…')
    }
    if (turnIndicator?.activityText?.trim()) {
      return turnIndicator.activityText.trim()
    }
    if (turnIndicator?.thinking) {
      return t('alma.chat.thinking', '思考中…')
    }
    if (agentWorking) {
      return t('alma.chat.working', '执行中…')
    }
    return null
  }, [agentWorking, t, turnIndicator])

  if (!activityLine && shownWorkers.length === 0) {
    return null
  }

  return (
    <View style={styles.stack} pointerEvents="box-none">
      {activityLine ? (
        <AlmaGlassSurface borderRadius={22} intensity={32} style={styles.pillSurface}>
          <View style={styles.pillRow}>
            <Hexagon size={15} color={colors.textSecondary} strokeWidth={1.9} />
            <Text style={styles.pillPrimary} numberOfLines={1}>
              {activityLine}
            </Text>
          </View>
        </AlmaGlassSurface>
      ) : null}

      {shownWorkers.length > 0 ? (
        <AlmaGlassSurface borderRadius={22} intensity={32} style={styles.pillSurface}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: workersExpanded }}
            onPress={() => {
              triggerSelection()
              setWorkersExpanded((open) => !open)
            }}
            style={({ pressed }) => [styles.pillRow, pressed && styles.pressed]}
          >
            <View style={styles.dots}>
              {shownWorkers.slice(0, 3).map((worker) => (
                <View
                  key={worker.dispatchId}
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        worker.state === 'failed' || worker.state === 'unexpected'
                          ? colors.statusRed
                          : worker.state === 'needs-you'
                            ? colors.agentQuestion
                            : LIVE_STATES.has(worker.state)
                              ? colors.agentDone
                              : colors.textMuted
                    }
                  ]}
                />
              ))}
            </View>
            <Text style={styles.pillPrimary} numberOfLines={1}>
              {t('alma.chat.threadCount', '{{count}} 条线程', { count: shownWorkers.length })}
            </Text>
            {shownWorkers[0]?.title ? (
              <Text style={styles.pillSecondary} numberOfLines={1}>
                {`· ${shownWorkers[0].title}`}
              </Text>
            ) : null}
            <View style={[styles.chevron, workersExpanded && styles.chevronOpen]}>
              <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
            </View>
          </Pressable>

          {workersExpanded ? (
            <View style={styles.workerList}>
              {shownWorkers.map((worker) => (
                <View key={worker.dispatchId} style={styles.workerItem}>
                  <Text style={styles.workerTitle} numberOfLines={1}>
                    {worker.title || worker.name}
                  </Text>
                  {worker.progressNote ? (
                    <Text style={styles.workerNote} numberOfLines={1}>
                      {worker.progressNote}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </AlmaGlassSurface>
      ) : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  stack: {
    paddingHorizontal: spacing.lg,
    gap: 8,
    marginBottom: 4
  },
  pillSurface: {
    width: '100%'
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill
  },
  pillPrimary: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    flexShrink: 0
  },
  pillSecondary: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.textSecondary
  },
  chevron: {
    marginLeft: 'auto'
  },
  chevronOpen: {
    transform: [{ rotate: '90deg' }]
  },
  workerList: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 6
  },
  workerItem: {
    gap: 1
  },
  workerTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textPrimary
  },
  workerNote: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
