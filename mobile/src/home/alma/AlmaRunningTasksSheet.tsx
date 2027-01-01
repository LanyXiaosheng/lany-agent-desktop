import { CheckCircle2, ChevronRight } from 'lucide-react-native'
import { Fragment, useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { agentStatusGroup, type AgentListRow } from '../../agents/agent-list-rows'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileHomeData } from '../use-mobile-home-data'

type Props = {
  visible: boolean
  data: MobileHomeData
  agentHandlers: AgentListRowHandlers
  onOpenAllAgents: () => void
  onClose: () => void
}

function formatRelativeZh(atMs: number | null | undefined, nowMs: number): string {
  if (!atMs || atMs <= 0) {
    return ''
  }
  const diffMin = Math.max(0, Math.round((nowMs - atMs) / 60_000))
  if (diffMin < 1) {
    return '刚刚'
  }
  if (diffMin < 60) {
    return `${diffMin} 分钟前`
  }
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) {
    return `${diffHr} 小时前`
  }
  const diffDay = Math.round(diffHr / 24)
  return `${diffDay} 天前`
}

function statusMeta(row: AgentListRow): {
  label: string
  tone: 'working' | 'question' | 'error' | 'done'
} {
  const group = agentStatusGroup(row.dotState)
  if (group === 'failed') {
    return { label: '失败', tone: 'error' }
  }
  if (group === 'needs-you') {
    return { label: '需要你', tone: 'question' }
  }
  if (group === 'working') {
    return { label: '运行中', tone: 'working' }
  }
  return { label: '完成', tone: 'done' }
}

/**
 * Real Alma Image 10 "运行中的任务" Bottom Sheet:
 * Shows active tasks at top (or calm checkmark empty state) and recent runs in a clean white card.
 */
export function AlmaRunningTasksSheet({
  visible,
  data,
  agentHandlers,
  onOpenAllAgents,
  onClose
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()

  const hostNameById = useMemo(
    () => new Map(data.sortedHosts.map((host) => [host.id, host.name])),
    [data.sortedHosts]
  )

  const { runningRows, recentRows } = useMemo(() => {
    const running: AgentListRow[] = []
    const recent: AgentListRow[] = []
    for (const row of data.activeAgents) {
      const group = agentStatusGroup(row.dotState)
      if (group === 'working' || group === 'needs-you') {
        running.push(row)
      } else {
        recent.push(row)
      }
    }
    return {
      runningRows: running,
      recentRows: recent.slice(0, 8)
    }
  }, [data.activeAgents])

  const openRow = (row: AgentListRow) => {
    triggerSelection()
    onClose()
    agentHandlers.onOpen(row)
  }

  const renderRow = (row: AgentListRow, index: number) => {
    const meta = statusMeta(row)
    const dotColor =
      meta.tone === 'error'
        ? colors.statusRed
        : meta.tone === 'question'
          ? colors.agentQuestion
          : meta.tone === 'working'
            ? colors.agentWorking
            : colors.textSecondary
    const rel = formatRelativeZh(row.timeAt, data.agentList.now)
    const hostName = hostNameById.get(row.hostId)
    const subtitle = [row.entry.workspaceName, hostName, rel].filter(Boolean).join(' · ')
    return (
      <Fragment key={row.key}>
        {index > 0 ? <View style={styles.separator} /> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => openRow(row)}
          style={({ pressed }) => [styles.taskRow, pressed && styles.pressed]}
        >
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
          <View style={styles.taskBody}>
            <View style={styles.taskTop}>
              <Text style={styles.taskTitle} numberOfLines={1}>
                {row.title}
              </Text>
              <Text
                style={[
                  styles.taskStatus,
                  meta.tone === 'error' && styles.taskStatusError,
                  meta.tone === 'question' && styles.taskStatusQuestion
                ]}
              >
                {meta.label}
              </Text>
              <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.8} />
            </View>
            {subtitle ? (
              <Text style={styles.taskSub} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Fragment>
    )
  }

  return (
    <BottomDrawer visible={visible} onClose={onClose}>
      <View style={styles.sheet}>
        <SheetHeader
          title={t('alma.tasks.sheetTitle', '运行中的任务')}
          trailing={{ label: t('common.done', '完成'), onPress: onClose }}
        />

        {runningRows.length === 0 ? (
          <View style={styles.emptyHero}>
            <CheckCircle2 size={32} color={colors.textSecondary} strokeWidth={1.7} />
            <Text style={styles.emptyTitle}>{t('alma.tasks.noneRunning', '没有在运行的任务')}</Text>
            <Text style={styles.emptySub}>
              {t(
                'alma.tasks.noneRunningDesc',
                '例行任务、你交给助手的工作以及智能体对话，运行时会显示在这里。'
              )}
            </Text>
          </View>
        ) : (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('alma.tasks.runningNow', '进行中')}</Text>
            <View style={styles.card}>{runningRows.map(renderRow)}</View>
          </View>
        )}

        {recentRows.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('alma.tasks.recent', '最近')}</Text>
            <View style={styles.card}>{recentRows.map(renderRow)}</View>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelection()
            onClose()
            onOpenAllAgents()
          }}
          style={({ pressed }) => [styles.footerLink, pressed && styles.pressed]}
        >
          <Text style={styles.footerLinkText}>
            {t('alma.tasks.viewAllAgents', '查看全部智能体')}
          </Text>
          <ChevronRight size={15} color={colors.accentBlue} strokeWidth={2} />
        </Pressable>
      </View>
    </BottomDrawer>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  sheet: {
    paddingBottom: spacing.md,
    gap: spacing.lg
  },
  emptyHero: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: 8
  },
  emptyTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    color: colors.textPrimary
  },
  emptySub: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center'
  },
  section: {
    gap: 8
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textSecondary,
    paddingHorizontal: 4
  },
  card: {
    backgroundColor: colors.bgBase,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    overflow: 'hidden'
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    marginTop: 7
  },
  taskBody: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  taskTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  taskTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.textPrimary
  },
  taskStatus: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textSecondary
  },
  taskStatusError: {
    color: colors.statusRed
  },
  taskStatusQuestion: {
    color: colors.agentQuestionText
  },
  taskSub: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.textSecondary
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 36,
    backgroundColor: colors.separator
  },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6
  },
  footerLinkText: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.accentBlue
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
