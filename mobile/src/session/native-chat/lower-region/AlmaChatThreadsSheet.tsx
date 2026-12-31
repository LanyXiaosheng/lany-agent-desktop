import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import type { WorkerDockEntry } from '../../../../../src/shared/orchestration/dock/worker-dock'
import { BottomDrawer } from '../../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../../components/nav-bar/SheetHeader'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { triggerSelection } from '../../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'

type SortMode = 'running' | 'recent'

const LIVE_STATES = new Set<WorkerDockEntry['state']>([
  'starting',
  'running',
  'waiting',
  'saving',
  'stopping',
  'needs-you'
])

function stateLabel(
  state: WorkerDockEntry['state'],
  t: ReturnType<typeof useMobileTranslation>
): string {
  switch (state) {
    case 'running':
    case 'starting':
      return t('alma.threads.running', '运行中')
    case 'needs-you':
      return t('alma.threads.needsYou', '等待你')
    case 'waiting':
    case 'saving':
      return t('alma.threads.waiting', '处理中')
    case 'stopping':
      return t('alma.threads.stopping', '停止中')
    case 'failed':
    case 'unexpected':
      return t('alma.threads.failed', '失败')
    default:
      return t('alma.threads.idle', '已完成')
  }
}

function statePriority(state: WorkerDockEntry['state']): number {
  if (state === 'needs-you') {
    return 0
  }
  if (LIVE_STATES.has(state)) {
    return 1
  }
  if (state === 'failed' || state === 'unexpected') {
    return 2
  }
  return 3
}

/**
 * Real Alma 00:38 & 01:26 Threads Overview BottomDrawer:
 * opened by tapping the floating `••• N 条线程 >` capsule above the composer.
 */
export function AlmaChatThreadsSheet({
  visible,
  workers,
  onClose
}: {
  visible: boolean
  workers: readonly WorkerDockEntry[]
  onClose: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [sortMode, setSortMode] = useState<SortMode>('running')

  const liveCount = useMemo(
    () => workers.filter((worker) => LIVE_STATES.has(worker.state)).length,
    [workers]
  )

  const sorted = useMemo(() => {
    const list = [...workers]
    list.sort((a, b) => {
      if (sortMode === 'running') {
        const diff = statePriority(a.state) - statePriority(b.state)
        if (diff !== 0) {
          return diff
        }
      }
      return (b.changedAt ?? b.startedAt ?? 0) - (a.changedAt ?? a.startedAt ?? 0)
    })
    return list
  }, [sortMode, workers])

  return (
    <BottomDrawer visible={visible} onClose={onClose} dragContentToDismiss>
      <SheetHeader
        title={t('alma.threads.title', '并行线程')}
        subtitle={t('alma.threads.summary', '{{live}} 运行中 · 共 {{total}} 条', {
          live: liveCount,
          total: workers.length
        })}
      />

      <View style={styles.sortRow}>
        {(
          [
            { id: 'running' as const, label: t('alma.threads.sortRunning', '运行中优先') },
            { id: 'recent' as const, label: t('alma.threads.sortRecent', '最近更新') }
          ] as const
        ).map((option) => {
          const selected = sortMode === option.id
          return (
            <Pressable
              key={option.id}
              onPress={() => {
                triggerSelection()
                setSortMode(option.id)
              }}
              style={[styles.sortChip, selected && styles.sortChipActive]}
            >
              <Text style={[styles.sortText, selected && styles.sortTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        <View style={styles.card}>
          {sorted.map((worker, index) => {
            const dotColor =
              worker.state === 'failed' || worker.state === 'unexpected'
                ? colors.statusRed
                : worker.state === 'needs-you'
                  ? colors.agentQuestion
                  : LIVE_STATES.has(worker.state)
                    ? colors.agentDone
                    : colors.textMuted
            const note = worker.progressNote || worker.reason || worker.settlement
            return (
              <View key={worker.dispatchId} style={[styles.row, index > 0 && styles.rowDivider]}>
                <View style={[styles.dot, { backgroundColor: dotColor }]} />
                <View style={styles.rowBody}>
                  <View style={styles.rowTop}>
                    <Text style={styles.title} numberOfLines={1}>
                      {worker.title || worker.name}
                    </Text>
                    <Text style={[styles.badge, { color: dotColor }]}>
                      {stateLabel(worker.state, t)}
                    </Text>
                  </View>
                  {note ? (
                    <Text style={styles.note} numberOfLines={2}>
                      {note}
                    </Text>
                  ) : null}
                  {worker.model || worker.agent ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {[worker.agent, worker.model].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                </View>
              </View>
            )
          })}
        </View>
      </ScrollView>
    </BottomDrawer>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: spacing.md,
    marginBottom: spacing.md
  },
  sortChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  sortChipActive: {
    backgroundColor: colors.textPrimary
  },
  sortText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary
  },
  sortTextActive: {
    color: colors.bgBase,
    fontWeight: '600'
  },
  scroll: {
    maxHeight: 380
  },
  list: {
    paddingBottom: spacing.lg
  },
  card: {
    backgroundColor: colors.bgBase,
    borderRadius: 16,
    overflow: 'hidden'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    marginTop: 6
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  title: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  badge: {
    fontSize: 12,
    fontWeight: '600'
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
