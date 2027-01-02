import { ChevronDown, ChevronRight, Plus } from 'lucide-react-native'
import { Fragment, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { asTopLevel, everyRow, hostAgents, type AgentListRow } from '../../agents/agent-list-rows'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { MobileEmptyIllustration } from '../../components/feedback/MobileEmptyIllustration'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileHomeData } from '../use-mobile-home-data'
import { isBotAgentRow, startOfTodayMs } from './alma-workspace-groups'
import { almaWorkspaceListStylesSheet as stylesSheet } from './alma-workspace-list-styles'
import {
  groupRowsByRepo,
  WorkspaceRepoGroupSection,
  WorkspaceThreadLine,
  type WorkspaceRepoGroup
} from './AlmaWorkspaceListRows'

type BucketId = 'today' | 'yesterday' | 'week' | 'earlier'
type WorkspaceGroupMode = 'time' | 'project'
type BucketItem = { kind: 'single'; row: AgentListRow } | ({ kind: 'group' } & WorkspaceRepoGroup)

function buildBucketItems(bucketId: BucketId, rows: readonly AgentListRow[]): BucketItem[] {
  return groupRowsByRepo(bucketId, rows).map((group) =>
    group.rows.length === 1 ? { kind: 'single', row: group.rows[0]! } : { kind: 'group', ...group }
  )
}

/**
 * Pure-white left-rail Workspaces view:
 * - Always exposes each thread's project directory (`📁 repo`) and branch badge without preview truncation.
 * - Supports instant switching between `按时间` (time buckets) and `按项目` (project directory tree).
 */
export function AlmaListsTimeAgentsView({
  data,
  handlers,
  query,
  onNewWorkspace
}: {
  data: MobileHomeData
  handlers: AgentListRowHandlers
  query: string
  onNewWorkspace?: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [refreshing, setRefreshing] = useState(false)
  const [groupMode, setGroupMode] = useState<WorkspaceGroupMode>('time')
  const [collapsedBuckets, setCollapsedBuckets] = useState<ReadonlySet<BucketId>>(() => new Set())
  const [collapsedRepos, setCollapsedRepos] = useState<ReadonlySet<string>>(() => new Set())

  const allRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const raw = data.sortedHosts
      .flatMap((host) => everyRow(hostAgents(data.agentList, host.id).roots).map(asTopLevel))
      .filter((row) => !isBotAgentRow(row))
    const matched = needle
      ? raw.filter(
          (row) =>
            row.title.toLowerCase().includes(needle) ||
            row.entry.workspaceName.toLowerCase().includes(needle) ||
            row.entry.repo.toLowerCase().includes(needle) ||
            row.entry.branch.toLowerCase().includes(needle)
        )
      : raw
    matched.sort((a, b) => b.timeAt - a.timeAt)
    return matched
  }, [data.agentList, data.sortedHosts, query])

  const projectGroups = useMemo(() => groupRowsByRepo('project', allRows), [allRows])

  const buckets = useMemo(() => {
    const todayStart = startOfTodayMs(data.agentList.now)
    const yesterdayStart = todayStart - 24 * 60 * 60_000
    const weekStart = todayStart - 7 * 24 * 60 * 60_000
    const today: AgentListRow[] = []
    const yesterday: AgentListRow[] = []
    const week: AgentListRow[] = []
    const earlier: AgentListRow[] = []
    for (const row of allRows) {
      if (row.timeAt >= todayStart) {
        today.push(row)
      } else if (row.timeAt >= yesterdayStart) {
        yesterday.push(row)
      } else if (row.timeAt >= weekStart) {
        week.push(row)
      } else {
        earlier.push(row)
      }
    }
    const specs: { id: BucketId; label: string; rows: AgentListRow[] }[] = [
      { id: 'today', label: t('alma.agents.today', '今天'), rows: today },
      { id: 'yesterday', label: t('alma.agents.yesterday', '昨天'), rows: yesterday },
      { id: 'week', label: t('alma.agents.pastWeek', '过去 7 天'), rows: week },
      { id: 'earlier', label: t('alma.agents.earlier', '更早'), rows: earlier }
    ]
    return specs
      .filter((b) => b.rows.length > 0)
      .map((b) => ({ ...b, items: buildBucketItems(b.id, b.rows) }))
  }, [allRows, data.agentList.now, t])

  const toggleBucket = (id: BucketId) => {
    triggerSelection()
    setCollapsedBuckets((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const toggleRepo = (key: string) => {
    triggerSelection()
    setCollapsedRepos((prev) => {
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
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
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
      {allRows.length > 0 ? (
        <View style={styles.modeBar}>
          <View style={styles.modeTabs}>
            {(
              [
                { id: 'time' as const, label: t('alma.workspaces.byTime', '按时间') },
                { id: 'project' as const, label: t('alma.workspaces.byProject', '按项目') }
              ] as const
            ).map((option) => {
              const selected = groupMode === option.id
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    triggerSelection()
                    setGroupMode(option.id)
                  }}
                  style={({ pressed }) => [
                    styles.modeChip,
                    selected && styles.modeChipActive,
                    pressed && styles.pressed
                  ]}
                >
                  <Text style={[styles.modeChipText, selected && styles.modeChipTextActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
          <Text style={styles.modeMeta}>
            {t('alma.workspaces.projectCount', '{{projects}} 个项目 · {{sessions}} 个会话', {
              projects: projectGroups.length,
              sessions: allRows.length
            })}
          </Text>
        </View>
      ) : null}

      {allRows.length === 0 ? (
        <View style={styles.emptyWrap}>
          <MobileEmptyIllustration kind="workspaces" size={112} />
          <Text style={styles.emptyTitle}>{t('alma.workspaces.empty', '暂无项目工作区会话')}</Text>
          <Text style={styles.emptyText}>
            {t('alma.workspaces.emptyHint', '在这里按项目目录与时间管理你的并行编码线程')}
          </Text>
          {onNewWorkspace ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                triggerSelection()
                onNewWorkspace()
              }}
              style={({ pressed }) => [styles.emptyBtn, pressed && styles.pressed]}
            >
              <Plus size={14} color={colors.textPrimary} strokeWidth={1.8} />
              <Text style={styles.emptyBtnText}>
                {t('alma.lists.newWorkspace', '新建工作区对话')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : groupMode === 'project' ? (
        <View style={styles.projectList}>
          {projectGroups.map((group, index) => (
            <Fragment key={group.key}>
              {index > 0 ? <View style={styles.bucketDivider} /> : null}
              <WorkspaceRepoGroupSection
                group={group}
                nowMs={data.agentList.now}
                open={query.trim().length > 0 || !collapsedRepos.has(group.key)}
                onToggle={toggleRepo}
                onOpen={handlers.onOpen}
              />
            </Fragment>
          ))}
        </View>
      ) : (
        buckets.map((bucket, bucketIndex) => {
          const isOpen = query.trim().length > 0 || !collapsedBuckets.has(bucket.id)
          return (
            <Fragment key={bucket.id}>
              {bucketIndex > 0 ? <View style={styles.bucketDivider} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                onPress={() => toggleBucket(bucket.id)}
                style={({ pressed }) => [styles.bucketHeader, pressed && styles.pressed]}
              >
                <Text style={styles.bucketLabel}>{bucket.label}</Text>
                {isOpen ? (
                  <ChevronDown size={15} color={colors.textMuted} strokeWidth={1.6} />
                ) : (
                  <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.6} />
                )}
              </Pressable>

              {isOpen ? (
                <View style={styles.bucketBody}>
                  {bucket.items.map((item) =>
                    item.kind === 'single' ? (
                      <WorkspaceThreadLine
                        key={item.row.key}
                        row={item.row}
                        nowMs={data.agentList.now}
                        nested={false}
                        onOpen={handlers.onOpen}
                      />
                    ) : (
                      <WorkspaceRepoGroupSection
                        key={item.key}
                        group={item}
                        nowMs={data.agentList.now}
                        open={query.trim().length > 0 || !collapsedRepos.has(item.key)}
                        onToggle={toggleRepo}
                        onOpen={handlers.onOpen}
                      />
                    )
                  )}
                </View>
              ) : null}
            </Fragment>
          )
        })
      )}
    </ScrollView>
  )
}
