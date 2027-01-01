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
import { AlmaRepoProjectCard } from './AlmaRepoProjectCard'
import { almaWorkspaceListStylesSheet } from './alma-workspace-list-styles'
import {
  defaultExpandedRepoKeys,
  groupAgentRowsByRepo,
  isActionableAgentRow,
  isBotAgentRow,
  startOfTodayMs,
  type TimeBucketId
} from './alma-workspace-groups'
import { AlmaWorkspaceThreadRow } from './AlmaWorkspaceThreadRow'

type ListViewMode = 'repo' | 'time'

/**
 * Redesigned multi-project Workspaces view (v0.0.85):
 * - Strictly excludes Bots (`isBotAgentRow`) so "工作区" shows only code/project repositories.
 * - Single-row horizontal project filter chips + right-side `按项目` / `按时间` toggle.
 * - Collapsible 1-Repo-1-Card hierarchy with top 2 most active repos expanded by default.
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
  const [viewMode, setViewMode] = useState<ListViewMode>('repo')
  const [selectedRepoKey, setSelectedRepoKey] = useState<string | null>(null)
  const [attentionOnly, setAttentionOnly] = useState(false)
  const [openBuckets, setOpenBuckets] = useState<Record<TimeBucketId, boolean>>({
    today: true,
    week: true,
    earlier: false
  })
  const [repoToggleOverrides, setRepoToggleOverrides] = useState<Record<string, boolean>>({})

  const { allRows, attentionCount } = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const raw = data.sortedHosts
      .flatMap((host) => everyRow(hostAgents(data.agentList, host.id).roots).map(asTopLevel))
      .filter((row) => !isBotAgentRow(row))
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

  const allRepoGroups = useMemo(() => groupAgentRowsByRepo(allRows), [allRows])

  const activeRepoKey = useMemo(
    () =>
      selectedRepoKey && allRepoGroups.some((repo) => repo.key === selectedRepoKey)
        ? selectedRepoKey
        : null,
    [allRepoGroups, selectedRepoKey]
  )

  const visibleRows = useMemo(() => {
    let rows = attentionOnly ? allRows.filter(isActionableAgentRow) : allRows
    if (activeRepoKey) {
      rows = rows.filter((row) => {
        const key = (
          row.entry.repo.trim() ||
          row.entry.workspaceName.trim() ||
          'Workspace'
        ).toLowerCase()
        return key === activeRepoKey
      })
    }
    return rows
  }, [activeRepoKey, allRows, attentionOnly])

  const visibleRepoGroups = useMemo(() => groupAgentRowsByRepo(visibleRows), [visibleRows])
  const defaultOpenRepos = useMemo(
    () => defaultExpandedRepoKeys(visibleRepoGroups, 2),
    [visibleRepoGroups]
  )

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

  const isRepoExpanded = (repoKey: string) => {
    if (query.trim().length > 0 || activeRepoKey !== null) {
      return true
    }
    const override = repoToggleOverrides[repoKey]
    return override !== undefined ? override : defaultOpenRepos.has(repoKey)
  }

  const toggleRepo = (repoKey: string) => {
    triggerSelection()
    const current = isRepoExpanded(repoKey)
    setRepoToggleOverrides((prev) => ({ ...prev, [repoKey]: !current }))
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
      <View style={styles.filterBarRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipStrip}
          style={styles.chipScroll}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: activeRepoKey === null && !attentionOnly }}
            onPress={() => {
              triggerSelection()
              setSelectedRepoKey(null)
              setAttentionOnly(false)
            }}
            style={[
              styles.projectChip,
              activeRepoKey === null && !attentionOnly && styles.projectChipActive
            ]}
          >
            <Text
              style={[
                styles.projectChipText,
                activeRepoKey === null && !attentionOnly && styles.projectChipTextActive
              ]}
            >
              {t('alma.workspaces.allProjects', '全部 ({{count}})', {
                count: allRepoGroups.length
              })}
            </Text>
          </Pressable>

          {attentionCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: attentionOnly }}
              onPress={() => {
                triggerSelection()
                setAttentionOnly((v) => !v)
              }}
              style={[styles.projectChip, attentionOnly && styles.projectChipAttentionActive]}
            >
              <Text
                style={[
                  styles.projectChipText,
                  attentionOnly && styles.projectChipAttentionTextActive
                ]}
              >
                {t('alma.workspaces.activeOnly', '进行中 {{count}}', { count: attentionCount })}
              </Text>
            </Pressable>
          ) : null}

          {allRepoGroups.map((repo) => {
            const selected = activeRepoKey === repo.key
            return (
              <Pressable
                key={repo.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  triggerSelection()
                  setSelectedRepoKey((prev) => (prev === repo.key ? null : repo.key))
                }}
                style={[styles.projectChip, selected && styles.projectChipActive]}
              >
                {repo.needsYouCount > 0 ? (
                  <View style={[styles.chipDot, { backgroundColor: colors.agentQuestion }]} />
                ) : repo.workingCount > 0 ? (
                  <View style={[styles.chipDot, { backgroundColor: colors.agentDone }]} />
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[styles.projectChipText, selected && styles.projectChipTextActive]}
                >
                  {repo.repoName}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            viewMode === 'repo'
              ? t('alma.workspaces.switchToTime', '切换为按时间排序')
              : t('alma.workspaces.switchToRepo', '切换为按项目分组')
          }
          onPress={() => {
            triggerSelection()
            setViewMode((prev) => (prev === 'repo' ? 'time' : 'repo'))
          }}
          style={({ pressed }) => [styles.viewToggleBtn, pressed && styles.pressed]}
        >
          {viewMode === 'repo' ? (
            <>
              <Clock size={12.5} color={colors.textSecondary} strokeWidth={2} />
              <Text style={styles.viewToggleText}>{t('alma.workspaces.byTime', '按时间')}</Text>
            </>
          ) : (
            <>
              <FolderGit2 size={12.5} color={colors.textSecondary} strokeWidth={2} />
              <Text style={styles.viewToggleText}>{t('alma.workspaces.byProject', '按项目')}</Text>
            </>
          )}
        </Pressable>
      </View>

      {visibleRows.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            {attentionOnly
              ? t('alma.workspaces.emptyActive', '当前没有运行中或待处理的项目会话')
              : t('alma.workspaces.empty', '暂无项目工作区会话')}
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
      ) : viewMode === 'repo' ? (
        <View style={styles.groupList}>
          {visibleRepoGroups.map((repo) => (
            <AlmaRepoProjectCard
              key={repo.key}
              repo={repo}
              nowMs={data.agentList.now}
              expanded={isRepoExpanded(repo.key)}
              onToggle={() => toggleRepo(repo.key)}
              onOpenRow={handlers.onOpen}
              onNewWorkspace={onNewWorkspace}
            />
          ))}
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
