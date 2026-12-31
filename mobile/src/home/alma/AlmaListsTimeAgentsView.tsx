import { ChevronDown, ChevronRight, Layers } from 'lucide-react-native'
import { Fragment, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  agentStatusGroup,
  asTopLevel,
  everyRow,
  hostAgents,
  type AgentListRow
} from '../../agents/agent-list-rows'
import { agentListPreview } from '../../agents/agent-list-row-text'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileHomeData } from '../use-mobile-home-data'
import { cleanPreviewText, formatRelativeTimeZh } from './alma-lists-recent-model'

type TimeBucketId = 'today' | 'week' | 'earlier'

type WorkspaceGroup = {
  key: string
  workspaceName: string
  rows: AgentListRow[]
  latestAt: number
}

function startOfTodayMs(nowMs: number): number {
  const d = new Date(nowMs)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function groupByWorkspace(rows: readonly AgentListRow[]): WorkspaceGroup[] {
  const map = new Map<string, WorkspaceGroup>()
  for (const row of rows) {
    const key = `${row.hostId}:${row.entry.worktreeId}`
    const existing = map.get(key)
    if (existing) {
      existing.rows.push(row)
      if (row.timeAt > existing.latestAt) {
        existing.latestAt = row.timeAt
      }
    } else {
      map.set(key, {
        key,
        workspaceName: row.entry.workspaceName || row.entry.repo,
        rows: [row],
        latestAt: row.timeAt
      })
    }
  }
  return [...map.values()].sort((a, b) => b.latestAt - a.latestAt)
}

/**
 * Real Alma 00:56-01:04 time-collapsible Agents view ("今天 ∨" / "过去 7 天 ∨" / "更早 N >")
 * with sibling threads nested cleanly under their workspace group.
 */
export function AlmaListsTimeAgentsView({
  data,
  handlers,
  query,
  onOpenFullList
}: {
  data: MobileHomeData
  handlers: AgentListRowHandlers
  query: string
  onOpenFullList: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [refreshing, setRefreshing] = useState(false)
  const [openBuckets, setOpenBuckets] = useState<Record<TimeBucketId, boolean>>({
    today: true,
    week: true,
    earlier: false
  })
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(() => new Set())

  const buckets = useMemo(() => {
    const now = data.agentList.now
    const todayStart = startOfTodayMs(now)
    const weekStart = todayStart - 7 * 24 * 60 * 60_000
    const needle = query.trim().toLowerCase()
    const allRows = data.sortedHosts.flatMap((host) =>
      everyRow(hostAgents(data.agentList, host.id).roots).map(asTopLevel)
    )
    const filtered = needle
      ? allRows.filter(
          (row) =>
            row.title.toLowerCase().includes(needle) ||
            row.entry.workspaceName.toLowerCase().includes(needle) ||
            row.entry.repo.toLowerCase().includes(needle)
        )
      : allRows
    filtered.sort((a, b) => b.timeAt - a.timeAt)
    const today: AgentListRow[] = []
    const week: AgentListRow[] = []
    const earlier: AgentListRow[] = []
    for (const row of filtered) {
      if (row.timeAt >= todayStart) {
        today.push(row)
      } else if (row.timeAt >= weekStart) {
        week.push(row)
      } else {
        earlier.push(row)
      }
    }
    return [
      { id: 'today' as const, label: t('alma.agents.today', '今天'), rows: today },
      { id: 'week' as const, label: t('alma.agents.pastWeek', '过去 7 天'), rows: week },
      { id: 'earlier' as const, label: t('alma.agents.earlier', '更早'), rows: earlier }
    ].filter((bucket) => bucket.rows.length > 0)
  }, [data.agentList, data.sortedHosts, query, t])

  const toggleBucket = (id: TimeBucketId) => {
    triggerSelection()
    setOpenBuckets((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleGroup = (key: string) => {
    triggerSelection()
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  const renderAgentRow = (row: AgentListRow, index: number) => {
    const group = agentStatusGroup(row.dotState)
    const dotColor =
      group === 'needs-you'
        ? colors.agentQuestion
        : group === 'failed'
          ? colors.statusRed
          : group === 'working'
            ? colors.agentWorking
            : colors.agentDone
    const preview = cleanPreviewText(agentListPreview(row.entry.agent, group, row.title))
    const rel = formatRelativeTimeZh(row.timeAt, data.agentList.now)
    return (
      <Fragment key={row.key}>
        {index > 0 ? <View style={styles.separator} /> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelection()
            handlers.onOpen(row)
          }}
          style={({ pressed }) => [styles.agentRow, pressed && styles.pressed]}
        >
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
          <View style={styles.agentBody}>
            <View style={styles.agentTop}>
              <Text style={styles.agentTitle} numberOfLines={1}>
                {row.title}
              </Text>
              {rel ? <Text style={styles.agentTime}>{rel}</Text> : null}
            </View>
            {preview ? (
              <Text style={styles.agentSub} numberOfLines={1}>
                {preview}
              </Text>
            ) : null}
            <Text style={styles.agentPath} numberOfLines={1}>
              {row.entry.workspaceName || row.entry.repo}
            </Text>
          </View>
        </Pressable>
      </Fragment>
    )
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true)
            void data.refreshAgents().finally(() => setRefreshing(false))
          }}
          tintColor={colors.textSecondary}
          colors={[colors.textSecondary]}
        />
      }
    >
      {buckets.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{t('alma.agents.empty', '暂无智能体对话')}</Text>
        </View>
      ) : (
        buckets.map((bucket) => {
          const isOpen = query.trim().length > 0 || openBuckets[bucket.id]
          const groups = groupByWorkspace(bucket.rows)
          return (
            <View key={bucket.id} style={styles.bucket}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                onPress={() => toggleBucket(bucket.id)}
                style={({ pressed }) => [styles.bucketHeader, pressed && styles.pressed]}
              >
                <Text style={styles.bucketLabel}>{`${bucket.label}  ${bucket.rows.length}`}</Text>
                {isOpen ? (
                  <ChevronDown size={15} color={colors.textMuted} strokeWidth={2} />
                ) : (
                  <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
                )}
              </Pressable>

              {isOpen ? (
                <View style={styles.groupList}>
                  {groups.map((grp) => {
                    const multi = grp.rows.length > 1
                    const grpCollapsed = multi && collapsedGroups.has(`${bucket.id}:${grp.key}`)
                    return (
                      <View key={grp.key} style={styles.card}>
                        {multi ? (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => toggleGroup(`${bucket.id}:${grp.key}`)}
                            style={({ pressed }) => [styles.wsHeader, pressed && styles.pressed]}
                          >
                            <Layers size={14} color={colors.textSecondary} strokeWidth={1.9} />
                            <Text style={styles.wsTitle} numberOfLines={1}>
                              {grp.workspaceName}
                            </Text>
                            <Text style={styles.wsCount}>{grp.rows.length}</Text>
                            {grpCollapsed ? (
                              <ChevronRight size={14} color={colors.textMuted} strokeWidth={2} />
                            ) : (
                              <ChevronDown size={14} color={colors.textMuted} strokeWidth={2} />
                            )}
                          </Pressable>
                        ) : null}
                        {!grpCollapsed ? grp.rows.map(renderAgentRow) : null}
                      </View>
                    )
                  })}
                </View>
              ) : null}
            </View>
          )
        })
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          triggerSelection()
          onOpenFullList()
        }}
        style={({ pressed }) => [styles.footerLink, pressed && styles.pressed]}
      >
        <Text style={styles.footerText}>{t('alma.agents.manageAll', '筛选与批量管理')}</Text>
        <ChevronRight size={14} color={colors.textMuted} strokeWidth={2} />
      </Pressable>
    </ScrollView>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 96,
    gap: spacing.md
  },
  bucket: {
    gap: 8
  },
  bucketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 4
  },
  bucketLabel: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textSecondary
  },
  groupList: {
    gap: 10
  },
  card: {
    backgroundColor: colors.sheetGroup,
    borderRadius: 18,
    overflow: 'hidden'
  },
  wsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator
  },
  wsTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textPrimary
  },
  wsCount: {
    fontSize: 12.5,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  agentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    marginTop: 7
  },
  agentBody: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  agentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  agentTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  agentTime: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  agentSub: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary
  },
  agentPath: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 33,
    backgroundColor: colors.separator
  },
  emptyCard: {
    paddingVertical: 44,
    borderRadius: 20,
    backgroundColor: colors.sheetGroup,
    alignItems: 'center'
  },
  emptyText: {
    fontSize: 14.5,
    color: colors.textMuted
  },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10
  },
  footerText: {
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.textMuted
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
