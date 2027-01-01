import {
  ChevronDown,
  ChevronRight,
  Clock,
  FolderGit2,
  Plus,
  SlidersHorizontal
} from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { asTopLevel, everyRow, hostAgents, type AgentListRow } from '../../agents/agent-list-rows'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileHomeData } from '../use-mobile-home-data'
import { almaWorkspaceListStylesSheet } from './alma-workspace-list-styles'
import {
  groupAgentRowsByWorkspace,
  isActionableAgentRow,
  startOfTodayMs,
  type TimeBucketId
} from './alma-workspace-groups'
import { AlmaWorkspaceThreadRow } from './AlmaWorkspaceThreadRow'

type ListViewMode = 'workspace' | 'time'

/**
 * Unified Workspaces & Agent Threads view for Lists Hub:
 * - Default "按工作区" groups threads cleanly under each workspace card with live status badges.
 * - "按时间" groups threads into unified collapsible cards ("今天 / 过去 7 天 / 更早").
 */
export function AlmaListsTimeAgentsView({
  data,
  handlers,
  query,
  onOpenFullList,
  onNewWorkspace,
  onOpenHostWorkspaces
}: {
  data: MobileHomeData
  handlers: AgentListRowHandlers
  query: string
  onOpenFullList: () => void
  onNewWorkspace?: () => void
  onOpenHostWorkspaces?: () => void
}) {
  const styles = useThemedStyles(almaWorkspaceListStylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [refreshing, setRefreshing] = useState(false)
  const [viewMode, setViewMode] = useState<ListViewMode>('workspace')
  const [attentionOnly, setAttentionOnly] = useState(false)
  const [openBuckets, setOpenBuckets] = useState<Record<TimeBucketId, boolean>>({
    today: true,
    week: true,
    earlier: false
  })
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(() => new Set())

  const { allRows, attentionCount } = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const raw = data.sortedHosts.flatMap((host) =>
      everyRow(hostAgents(data.agentList, host.id).roots).map(asTopLevel)
    )
    const matched = needle
      ? raw.filter(
          (row) =>
            row.title.toLowerCase().includes(needle) ||
            row.entry.workspaceName.toLowerCase().includes(needle) ||
            row.entry.repo.toLowerCase().includes(needle)
        )
      : raw
    matched.sort((a, b) => b.timeAt - a.timeAt)
    return { allRows: matched, attentionCount: matched.filter(isActionableAgentRow).length }
  }, [data.agentList, data.sortedHosts, query])

  const visibleRows = useMemo(
    () => (attentionOnly ? allRows.filter(isActionableAgentRow) : allRows),
    [allRows, attentionOnly]
  )

  const workspaceGroups = useMemo(() => groupAgentRowsByWorkspace(visibleRows), [visibleRows])

  const timeBuckets = useMemo(() => {
    const todayStart = startOfTodayMs(data.agentList.now)
    const weekStart = todayStart - 7 * 24 * 60 * 60_000
    const today: AgentListRow[] = []
    const week: AgentListRow[] = []
    const earlier: AgentListRow[] = []
    for (const row of visibleRows) {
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
  }, [data.agentList.now, t, visibleRows])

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
      <View style={styles.toolbar}>
        <View style={styles.modeSwitch}>
          {(
            [
              {
                id: 'workspace' as const,
                label: t('alma.workspaces.byWorkspace', '按工作区'),
                icon: FolderGit2
              },
              { id: 'time' as const, label: t('alma.workspaces.byTime', '按时间'), icon: Clock }
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = viewMode === id
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerSelection()
                  setViewMode(id)
                }}
                style={[styles.modeChip, active && styles.modeChipActive]}
              >
                <Icon
                  size={12.5}
                  color={active ? colors.textPrimary : colors.textMuted}
                  strokeWidth={2}
                />
                <Text style={[styles.modeChipText, active && styles.modeChipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {attentionCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: attentionOnly }}
            onPress={() => {
              triggerSelection()
              setAttentionOnly((v) => !v)
            }}
            style={[styles.filterChip, attentionOnly && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, attentionOnly && styles.filterChipTextActive]}>
              {t('alma.workspaces.activeOnly', '进行中 {{count}}', { count: attentionCount })}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {visibleRows.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            {attentionOnly
              ? t('alma.workspaces.emptyActive', '当前没有运行中或待处理的会话')
              : t('alma.workspaces.empty', '暂无活跃工作区会话')}
          </Text>
          {onNewWorkspace ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                triggerSelection()
                onNewWorkspace()
              }}
              style={({ pressed }) => [styles.emptyAction, pressed && styles.pressed]}
            >
              <Plus size={14} color={colors.accentBlue} strokeWidth={2.2} />
              <Text style={styles.emptyActionText}>
                {t('alma.lists.newWorkspace', '新建工作区对话')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : viewMode === 'workspace' ? (
        <View style={styles.groupList}>
          {workspaceGroups.map((grp) => {
            const collapsed = collapsedGroups.has(`ws:${grp.key}`)
            const showRepo = grp.repoName && grp.repoName !== grp.workspaceName
            return (
              <View key={grp.key} style={styles.card}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !collapsed }}
                  onPress={() => toggleGroup(`ws:${grp.key}`)}
                  style={({ pressed }) => [
                    styles.wsHeader,
                    collapsed && styles.wsHeaderCollapsed,
                    pressed && styles.pressed
                  ]}
                >
                  <View style={styles.wsIconWrap}>
                    <FolderGit2 size={14} color={colors.textSecondary} strokeWidth={1.9} />
                  </View>
                  <View style={styles.wsTitleCol}>
                    <Text style={styles.wsTitle} numberOfLines={1}>
                      {grp.workspaceName}
                    </Text>
                    {showRepo ? (
                      <Text style={styles.wsRepo} numberOfLines={1}>
                        {grp.repoName}
                      </Text>
                    ) : null}
                  </View>
                  {grp.needsYouCount > 0 ? (
                    <View style={styles.wsBadge}>
                      <Text style={styles.wsBadgeText}>{grp.needsYouCount}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.wsCount}>{grp.rows.length}</Text>
                  {collapsed ? (
                    <ChevronRight size={14} color={colors.textMuted} strokeWidth={2} />
                  ) : (
                    <ChevronDown size={14} color={colors.textMuted} strokeWidth={2} />
                  )}
                </Pressable>
                {!collapsed
                  ? grp.rows.map((row, idx) => (
                      <AlmaWorkspaceThreadRow
                        key={row.key}
                        row={row}
                        nowMs={data.agentList.now}
                        showDivider={idx > 0}
                        showWorkspaceTag={false}
                        onOpen={handlers.onOpen}
                      />
                    ))
                  : null}
              </View>
            )
          })}
        </View>
      ) : (
        timeBuckets.map((bucket) => {
          const isOpen = query.trim().length > 0 || openBuckets[bucket.id]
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
                <View style={styles.card}>
                  {bucket.rows.map((row, idx) => (
                    <AlmaWorkspaceThreadRow
                      key={row.key}
                      row={row}
                      nowMs={data.agentList.now}
                      showDivider={idx > 0}
                      showWorkspaceTag
                      onOpen={handlers.onOpen}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          )
        })
      )}

      <View style={styles.footerActions}>
        {onOpenHostWorkspaces ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onOpenHostWorkspaces()
            }}
            style={({ pressed }) => [styles.footerLink, pressed && styles.pressed]}
          >
            <FolderGit2 size={14} color={colors.textMuted} strokeWidth={1.9} />
            <Text style={styles.footerText}>
              {t('alma.workspaces.browseAll', '浏览电脑全部工作区')}
            </Text>
            <ChevronRight size={14} color={colors.textMuted} strokeWidth={2} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelection()
            onOpenFullList()
          }}
          style={({ pressed }) => [styles.footerLink, pressed && styles.pressed]}
        >
          <SlidersHorizontal size={13.5} color={colors.textMuted} strokeWidth={1.9} />
          <Text style={styles.footerText}>{t('alma.agents.manageAll', '筛选与批量管理')}</Text>
          <ChevronRight size={14} color={colors.textMuted} strokeWidth={2} />
        </Pressable>
      </View>
    </ScrollView>
  )
}
