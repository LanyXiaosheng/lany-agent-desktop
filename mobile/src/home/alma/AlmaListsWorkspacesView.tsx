import { ChevronRight, FolderGit2, Monitor, Plus } from 'lucide-react-native'
import { Fragment, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  agentStatusGroup,
  asTopLevel,
  everyRow,
  hostAgents,
  type AgentListRow
} from '../../agents/agent-list-rows'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import type { HostCatalogEntry } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileHomeData } from '../use-mobile-home-data'
import { formatRelativeTimeZh } from './alma-lists-recent-model'

type WorkspaceSummary = {
  key: string
  workspaceName: string
  repo: string
  hostName: string
  latestRow: AgentListRow
  totalThreads: number
  workingCount: number
  needsYouCount: number
  failedCount: number
}

/**
 * Unified Workspaces directory: shows paired computers (tap to open full workspace browser)
 * and active project workspaces with live thread status counts.
 */
export function AlmaListsWorkspacesView({
  data,
  query,
  handlers,
  onOpenHost,
  onPairDesktop,
  onNewWorkspace
}: {
  data: MobileHomeData
  query: string
  handlers: AgentListRowHandlers
  onOpenHost: (host: HostCatalogEntry) => void
  onPairDesktop: () => void
  onNewWorkspace?: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [refreshing, setRefreshing] = useState(false)

  const workspaces = useMemo<WorkspaceSummary[]>(() => {
    const needle = query.trim().toLowerCase()
    const byKey = new Map<string, WorkspaceSummary>()
    for (const host of data.sortedHosts) {
      const rows = everyRow(hostAgents(data.agentList, host.id).roots).map(asTopLevel)
      for (const row of rows) {
        const wsName = row.entry.workspaceName || row.entry.repo
        const repo = row.entry.repo || wsName
        if (
          needle &&
          !wsName.toLowerCase().includes(needle) &&
          !repo.toLowerCase().includes(needle) &&
          !row.title.toLowerCase().includes(needle)
        ) {
          continue
        }
        const key = `${host.id}:${row.entry.worktreeId}`
        const group = agentStatusGroup(row.dotState)
        const existing = byKey.get(key)
        if (existing) {
          existing.totalThreads += 1
          if (group === 'working') {
            existing.workingCount += 1
          } else if (group === 'needs-you') {
            existing.needsYouCount += 1
          } else if (group === 'failed') {
            existing.failedCount += 1
          }
          if (row.timeAt > existing.latestRow.timeAt) {
            existing.latestRow = row
          }
        } else {
          byKey.set(key, {
            key,
            workspaceName: wsName,
            repo,
            hostName: host.name,
            latestRow: row,
            totalThreads: 1,
            workingCount: group === 'working' ? 1 : 0,
            needsYouCount: group === 'needs-you' ? 1 : 0,
            failedCount: group === 'failed' ? 1 : 0
          })
        }
      }
    }
    return [...byKey.values()].sort((a, b) => b.latestRow.timeAt - a.latestRow.timeAt)
  }, [data.agentList, data.sortedHosts, query])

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
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{t('alma.workspaces.computers', '工作区电脑')}</Text>
          {onNewWorkspace ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                triggerSelection()
                onNewWorkspace()
              }}
              style={({ pressed }) => [styles.headAction, pressed && styles.pressed]}
            >
              <Plus size={14} color={colors.accentBlue} strokeWidth={2.2} />
              <Text style={styles.headActionText}>{t('alma.workspaces.new', '新建工作区')}</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.card}>
          {data.sortedHostCatalog.map((host, index) => {
            const connected = data.hostStates[host.id] === 'connected'
            const info = data.worktreeInfo[host.id]
            const summary = connected
              ? info && info.totalWorktrees > 0
                ? t('alma.workspaces.hostSummary', '{{total}} 个工作区 · {{active}} 个活跃', {
                    total: info.totalWorktrees,
                    active: info.activeCount
                  })
                : t('alma.workspaces.connected', '已连接 · 点击浏览全部工作区')
              : t('alma.workspaces.offline', '离线')
            return (
              <Fragment key={host.id}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    triggerSelection()
                    onOpenHost(host)
                  }}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <View style={styles.iconBox}>
                    <Monitor
                      size={16}
                      color={connected ? colors.textPrimary : colors.textMuted}
                      strokeWidth={1.9}
                    />
                  </View>
                  <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: connected ? colors.agentDone : colors.textMuted }
                        ]}
                      />
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {host.name}
                      </Text>
                    </View>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {summary}
                    </Text>
                  </View>
                  <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
                </Pressable>
              </Fragment>
            )
          })}
          {data.sortedHostCatalog.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                triggerSelection()
                onPairDesktop()
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Plus size={16} color={colors.accentBlue} strokeWidth={2.2} />
              <Text style={[styles.rowTitle, { color: colors.accentBlue }]}>
                {t('home.computers.pairComputer', '配对电脑')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {t('alma.workspaces.recentList', '最近活跃工作区 ({{count}})', {
            count: workspaces.length
          })}
        </Text>
        {workspaces.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {t('alma.workspaces.empty', '暂无匹配的工作区会话')}
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            {workspaces.map((ws, index) => {
              const rel = formatRelativeTimeZh(ws.latestRow.timeAt, data.agentList.now)
              return (
                <Fragment key={ws.key}>
                  {index > 0 ? <View style={styles.separator} /> : null}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      triggerSelection()
                      handlers.onOpen(ws.latestRow)
                    }}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <View style={styles.iconBox}>
                      <FolderGit2 size={16} color={colors.textSecondary} strokeWidth={1.9} />
                    </View>
                    <View style={styles.rowBody}>
                      <View style={styles.rowTop}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {ws.workspaceName}
                        </Text>
                        {rel ? <Text style={styles.rowTime}>{rel}</Text> : null}
                      </View>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {ws.latestRow.title}
                      </Text>
                      <View style={styles.metaRow}>
                        <Text style={styles.metaText} numberOfLines={1}>
                          {ws.repo !== ws.workspaceName
                            ? `${ws.repo} · ${ws.totalThreads} 条会话`
                            : `${ws.hostName} · ${ws.totalThreads} 条会话`}
                        </Text>
                        {ws.needsYouCount > 0 ? (
                          <View style={[styles.pill, { backgroundColor: colors.agentQuestion }]}>
                            <Text style={styles.pillLightText}>待处理 {ws.needsYouCount}</Text>
                          </View>
                        ) : ws.workingCount > 0 ? (
                          <View style={[styles.pill, styles.pillWorking]}>
                            <Text style={[styles.pillText, { color: colors.agentWorking }]}>
                              运行中 {ws.workingCount}
                            </Text>
                          </View>
                        ) : ws.failedCount > 0 ? (
                          <View style={[styles.pill, styles.pillFailed]}>
                            <Text style={[styles.pillText, { color: colors.statusRed }]}>
                              异常 {ws.failedCount}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                    <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
                  </Pressable>
                </Fragment>
              )
            })}
          </View>
        )}
      </View>
    </ScrollView>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 96,
    gap: spacing.lg
  },
  section: { gap: 8 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.textSecondary,
    paddingHorizontal: 4
  },
  headAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  headActionText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.accentBlue
  },
  card: {
    backgroundColor: colors.sheetGroup,
    borderRadius: 18,
    overflow: 'hidden'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: radii.pill },
  rowTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  rowTime: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  rowSub: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  metaText: { flex: 1, minWidth: 0, fontSize: 11.5, lineHeight: 15, color: colors.textMuted },
  pill: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: radii.pill
  },
  pillWorking: { backgroundColor: colors.bgRaised },
  pillFailed: { backgroundColor: colors.noticeErrorSurface },
  pillText: { fontSize: 10.5, lineHeight: 14, fontWeight: '600' },
  pillLightText: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '700',
    color: colors.onAgentQuestion
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 60,
    backgroundColor: colors.separator
  },
  emptyCard: {
    paddingVertical: 36,
    borderRadius: 18,
    backgroundColor: colors.sheetGroup,
    alignItems: 'center'
  },
  emptyText: { fontSize: 14, color: colors.textMuted },
  pressed: { opacity: feedback.pressedOpacity }
}))
