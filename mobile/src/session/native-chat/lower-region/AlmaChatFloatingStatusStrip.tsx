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
import { AlmaChatThreadsSheet } from './AlmaChatThreadsSheet'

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
 * Real Alma 00:38 & 01:26 floating frosted status capsules stacked above the composer:
 * 1) Active turn / squad status pill (`⬡ status · activity`)
 * 2) Parallel workers / threads pill (`••• N 条线程 · summary >`) opening AlmaChatThreadsSheet
 */
export function AlmaChatFloatingStatusStrip({ agentWorking, turnIndicator, workerDock }: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [threadsSheetOpen, setThreadsSheetOpen] = useState(false)

  const allWorkers = workerDock ?? []
  const liveWorkers = useMemo(
    () => allWorkers.filter((entry) => LIVE_STATES.has(entry.state)),
    [allWorkers]
  )
  const shownWorkers = liveWorkers.length > 0 ? liveWorkers : allWorkers.slice(0, 4)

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
            onPress={() => {
              triggerSelection()
              setThreadsSheetOpen(true)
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
              {t('alma.chat.threadCount', '{{count}} 条线程', { count: allWorkers.length })}
            </Text>
            {shownWorkers[0]?.title ? (
              <Text style={styles.pillSecondary} numberOfLines={1}>
                {`· ${shownWorkers[0].title}`}
              </Text>
            ) : null}
            <View style={styles.chevron}>
              <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
            </View>
          </Pressable>
        </AlmaGlassSurface>
      ) : null}

      <AlmaChatThreadsSheet
        visible={threadsSheetOpen}
        workers={allWorkers}
        onClose={() => setThreadsSheetOpen(false)}
      />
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
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
