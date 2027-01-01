import { ChevronDown, ChevronRight, FolderGit2, Plus } from 'lucide-react-native'
import { Fragment, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import {
  agentStatusGroup,
  asTopLevel,
  everyRow,
  hostAgents,
  type AgentListRow
} from '../../agents/agent-list-rows'
import { agentListPreview } from '../../agents/agent-list-row-text'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileHomeData } from '../use-mobile-home-data'
import { cleanPreviewText, formatRelativeTimeZh } from './alma-lists-recent-model'
import { isBotAgentRow, startOfTodayMs } from './alma-workspace-groups'
import { almaWorkspaceListStylesSheet as stylesSheet } from './alma-workspace-list-styles'

type BucketId = 'today' | 'yesterday' | 'week' | 'earlier'

type BucketItem =
  | { kind: 'single'; row: AgentListRow }
  | { kind: 'group'; key: string; repoName: string; rows: AgentListRow[] }

function buildBucketItems(bucketId: BucketId, rows: readonly AgentListRow[]): BucketItem[] {
  const byRepo = new Map<string, { repoName: string; rows: AgentListRow[] }>()
  const order: string[] = []
  for (const row of rows) {
    const repoName = row.entry.repo.trim() || row.entry.workspaceName.trim() || 'Workspace'
    const key = repoName.toLowerCase()
    const existing = byRepo.get(key)
    if (existing) {
      existing.rows.push(row)
    } else {
      order.push(key)
      byRepo.set(key, { repoName, rows: [row] })
    }
  }
  return order.map((key) => {
    const entry = byRepo.get(key)!
    if (entry.rows.length === 1) {
      return { kind: 'single', row: entry.rows[0]! }
    }
    return {
      kind: 'group',
      key: `${bucketId}:${key}`,
      repoName: entry.repoName,
      rows: entry.rows
    }
  })
}

function ThreadLine({
  row,
  nowMs,
  nested,
  onOpen
}: {
  row: AgentListRow
  nowMs: number
  nested: boolean
  onOpen: (row: AgentListRow) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const group = agentStatusGroup(row.dotState)
  const preview = cleanPreviewText(agentListPreview(row.entry.agent, group, row.title))
  const rel = formatRelativeTimeZh(row.timeAt, nowMs)
  const branch = row.entry.workspaceName || row.entry.branch
  const repo = row.entry.repo
  const pathHint = nested
    ? branch && branch !== repo
      ? branch
      : ''
    : repo && branch && branch !== repo
      ? `${repo} · ${branch}`
      : repo || branch

  const subLine = [preview, pathHint].filter(Boolean).join(' · ')
  const liveTone =
    group === 'working'
      ? { label: t('alma.agents.badgeWorking', '运行中'), color: colors.accentBlue }
      : group === 'needs-you'
        ? { label: t('alma.agents.badgeNeedsYou', '待处理'), color: colors.agentQuestionText }
        : group === 'failed'
          ? { label: t('alma.agents.badgeFailed', '异常'), color: colors.statusRed }
          : null

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        triggerSelection()
        onOpen(row)
      }}
      style={({ pressed }) => [styles.threadRow, pressed && styles.pressed]}
    >
      <View style={styles.threadMain}>
        <View style={styles.threadTop}>
          <Text style={styles.threadTitle} numberOfLines={1}>
            {row.title}
          </Text>
          {liveTone ? (
            <View style={styles.livePill}>
              <Text style={[styles.livePillText, { color: liveTone.color }]}>{liveTone.label}</Text>
            </View>
          ) : null}
          {rel ? <Text style={styles.threadTime}>{rel}</Text> : null}
        </View>
        <View style={styles.threadSubRow}>
          {row.entry.agent.agentType ? (
            <MobileAgentIcon agentId={row.entry.agent.agentType} size={12} />
          ) : null}
          <Text style={styles.threadSub} numberOfLines={1}>
            {subLine || t('alma.agents.noPreview', '点击查看对话')}
          </Text>
        </View>
      </View>
      <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.6} />
    </Pressable>
  )
}

/**
 * Pure-white left-rail Workspaces view aligned pixel-for-pixel with Reference Fig 1:
 * - Zero gray-on-gray card boxes, zero black filter bars, zero history green-dot noise.
 * - Collapsible time groups (`今天` / `昨天` / `过去 7 天` / `更早`) on pure canvas.
 * - Multi-thread repositories render with a delicate 1.5px vertical left guide rail.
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
            row.entry.repo.toLowerCase().includes(needle)
        )
      : raw
    matched.sort((a, b) => b.timeAt - a.timeAt)
    return matched
  }, [data.agentList, data.sortedHosts, query])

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
      {buckets.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>{t('alma.workspaces.empty', '暂无项目工作区会话')}</Text>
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
                  {bucket.items.map((item) => {
                    if (item.kind === 'single') {
                      return (
                        <ThreadLine
                          key={item.row.key}
                          row={item.row}
                          nowMs={data.agentList.now}
                          nested={false}
                          onOpen={handlers.onOpen}
                        />
                      )
                    }
                    const repoOpen = query.trim().length > 0 || !collapsedRepos.has(item.key)
                    return (
                      <View key={item.key} style={styles.repoGroup}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ expanded: repoOpen }}
                          onPress={() => toggleRepo(item.key)}
                          style={({ pressed }) => [styles.repoHeader, pressed && styles.pressed]}
                        >
                          <FolderGit2 size={16} color={colors.textMuted} strokeWidth={1.6} />
                          <Text style={styles.repoTitle} numberOfLines={1}>
                            {item.repoName}
                          </Text>
                          {repoOpen ? (
                            <ChevronDown size={15} color={colors.textMuted} strokeWidth={1.6} />
                          ) : (
                            <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.6} />
                          )}
                        </Pressable>

                        {repoOpen ? (
                          <View style={styles.railWrap}>
                            {item.rows.map((row) => (
                              <ThreadLine
                                key={row.key}
                                row={row}
                                nowMs={data.agentList.now}
                                nested
                                onOpen={handlers.onOpen}
                              />
                            ))}
                          </View>
                        ) : null}
                      </View>
                    )
                  })}
                </View>
              ) : null}
            </Fragment>
          )
        })
      )}
    </ScrollView>
  )
}
