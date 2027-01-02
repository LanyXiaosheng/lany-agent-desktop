import { ChevronRight } from 'lucide-react-native'
import { useContext, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import type { WorkerDockEntry } from '../../../../../src/shared/orchestration/dock/worker-dock'
import type { NativeChatLiveTurnIndicator } from '../../../../../src/shared/native-chat/transcript/turns/native-chat-turn-status'
import { AlmaGlassSurface } from '../../../components/alma/AlmaGlassSurface'
import { AlmaWorkspaceNodeIcon } from '../../../components/icons/MobileAlmaIcons'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { triggerSelection } from '../../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import { AlmaSessionWorkspaceContext } from '../../alma-session-workspace-context'
import type { MobileNativeChatSessionOptionPickersProps } from '../input/session-options/MobileNativeChatSessionOptionPickers'
import { AlmaChatFloatingModePill, hasFloatingModeOption } from './AlmaChatFloatingModePill'
import { AlmaChatThreadsSheet } from './AlmaChatThreadsSheet'

type Props = {
  agentWorking?: boolean
  turnIndicator?: NativeChatLiveTurnIndicator | null
  workerDock?: readonly WorkerDockEntry[]
  sessionOptions?: MobileNativeChatSessionOptionPickersProps | null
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
 * Floating frosted capsules stacked above the composer (Prototype Fig 9):
 * 1) Active turn activity pill (`⬡ status · activity`) when running
 * 2) Parallel workers OR workspace threads pill (`⬡ workspace · N 条线程 ›`)
 * 3) Floating split mode pill (`✈ Ship | ∨` / `✈ Plan | ∨`) opposite the `↓` FAB
 */
export function AlmaChatFloatingStatusStrip({
  agentWorking,
  turnIndicator,
  workerDock,
  sessionOptions
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const workspaceInfo = useContext(AlmaSessionWorkspaceContext)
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

  const showWorkspaceStrip =
    shownWorkers.length === 0 &&
    workspaceInfo !== null &&
    !workspaceInfo.isBotChat &&
    workspaceInfo.workspaceName.length > 0

  const showModePill = hasFloatingModeOption(sessionOptions)

  if (!activityLine && shownWorkers.length === 0 && !showWorkspaceStrip && !showModePill) {
    return null
  }

  return (
    <View style={styles.stack} pointerEvents="box-none">
      {activityLine ? (
        <AlmaGlassSurface borderRadius={22} intensity={32} style={styles.pillSurface}>
          <View style={styles.pillRow}>
            <AlmaWorkspaceNodeIcon
              size={16}
              color={colors.textSecondary}
              accent={colors.accentBlue}
            />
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
      ) : showWorkspaceStrip ? (
        <AlmaGlassSurface borderRadius={22} intensity={32} style={styles.pillSurface}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('alma.chat.openWorkspaceTabs', '打开工作区线程与面板')}
            onPress={() => {
              triggerSelection()
              workspaceInfo.onOpenTabs()
            }}
            style={({ pressed }) => [styles.pillRow, pressed && styles.pressed]}
          >
            <AlmaWorkspaceNodeIcon
              size={16}
              color={colors.textSecondary}
              accent={colors.accentBlue}
            />
            <Text style={styles.pillPrimary} numberOfLines={1}>
              {workspaceInfo.workspaceName}
            </Text>
            {workspaceInfo.tabCount > 0 ? (
              <Text style={styles.pillSecondary} numberOfLines={1}>
                {`· ${t('alma.chat.threadCount', '{{count}} 条线程', { count: workspaceInfo.tabCount })}`}
              </Text>
            ) : null}
            <View style={styles.chevron}>
              <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
            </View>
          </Pressable>
        </AlmaGlassSurface>
      ) : null}

      <AlmaChatFloatingModePill sessionOptions={sessionOptions} />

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
    gap: 6,
    marginBottom: 2
  },
  pillSurface: {
    width: '100%'
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8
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
    flexShrink: 1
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
