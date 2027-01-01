import { ChevronDown, ChevronRight, FolderGit2, GitBranch, Plus } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { AgentListRow } from '../../agents/agent-list-rows'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { formatRelativeTimeZh } from './alma-lists-recent-model'
import type { RepoProjectGroup } from './alma-workspace-groups'
import { AlmaWorkspaceThreadRow } from './AlmaWorkspaceThreadRow'

const MAX_THREADS_PER_BRANCH = 2

export function AlmaRepoProjectCard({
  repo,
  nowMs,
  expanded,
  onToggle,
  onOpenRow,
  onNewWorkspace
}: {
  repo: RepoProjectGroup
  nowMs: number
  expanded: boolean
  onToggle: () => void
  onOpenRow: (row: AgentListRow) => void
  onNewWorkspace?: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [expandedBranches, setExpandedBranches] = useState<ReadonlySet<string>>(() => new Set())
  const rel = formatRelativeTimeZh(repo.latestAt, nowMs)

  const toggleBranchMore = (branchKey: string) => {
    triggerSelection()
    setExpandedBranches((prev) => {
      const next = new Set(prev)
      if (next.has(branchKey)) {
        next.delete(branchKey)
      } else {
        next.add(branchKey)
      }
      return next
    })
  }

  const branchSummary = t(
    'alma.workspaces.repoCompactMeta',
    '{{branches}} 工作区 · {{threads}} 会话',
    {
      branches: repo.branches.length,
      threads: repo.totalThreads
    }
  )

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.repoHeader,
          !expanded && styles.repoHeaderCollapsed,
          pressed && styles.pressed
        ]}
      >
        <View style={styles.repoIconWrap}>
          <FolderGit2 size={15} color={colors.textSecondary} strokeWidth={1.9} />
        </View>
        <View style={styles.repoTitleCol}>
          <Text style={styles.repoTitle} numberOfLines={1}>
            {repo.repoName}
          </Text>
          {!expanded ? (
            <Text style={styles.repoMeta} numberOfLines={1}>
              {rel ? `${branchSummary} · ${rel}` : branchSummary}
            </Text>
          ) : null}
        </View>

        {repo.needsYouCount > 0 ? (
          <View style={styles.badgeNeeds}>
            <Text style={styles.badgeNeedsText}>{repo.needsYouCount}</Text>
          </View>
        ) : repo.workingCount > 0 ? (
          <View style={styles.statusDotWorking} />
        ) : repo.failedCount > 0 ? (
          <View style={styles.statusDotFailed} />
        ) : null}

        {expanded && onNewWorkspace ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('alma.workspaces.new', '新建工作区')}
            hitSlop={8}
            onPress={(e) => {
              e.stopPropagation()
              triggerSelection()
              onNewWorkspace()
            }}
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          >
            <Plus size={14} color={colors.textSecondary} strokeWidth={2.2} />
          </Pressable>
        ) : null}

        {expanded ? (
          <ChevronDown size={15} color={colors.textMuted} strokeWidth={2} />
        ) : (
          <ChevronRight size={15} color={colors.textMuted} strokeWidth={2} />
        )}
      </Pressable>

      {expanded
        ? repo.branches.map((branch, branchIdx) => {
            const showBranchBar =
              repo.branches.length > 1 ||
              branch.branchName.trim().toLowerCase() !== repo.repoName.trim().toLowerCase()
            const branchOpen = expandedBranches.has(branch.key)
            const visibleRows = branchOpen
              ? branch.rows
              : branch.rows.slice(0, MAX_THREADS_PER_BRANCH)
            const hiddenCount = branch.rows.length - visibleRows.length

            return (
              <View key={branch.key} style={[branchIdx > 0 && styles.branchDivider]}>
                {showBranchBar ? (
                  <View style={styles.branchHeader}>
                    <GitBranch size={12} color={colors.textMuted} strokeWidth={2} />
                    <Text style={styles.branchTitle} numberOfLines={1}>
                      {branch.branchName}
                    </Text>
                    <Text style={styles.branchCount}>{branch.rows.length}</Text>
                  </View>
                ) : null}

                {visibleRows.map((row, idx) => (
                  <AlmaWorkspaceThreadRow
                    key={row.key}
                    row={row}
                    nowMs={nowMs}
                    showDivider={idx > 0}
                    showWorkspaceTag={false}
                    onOpen={onOpenRow}
                  />
                ))}

                {hiddenCount > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => toggleBranchMore(branch.key)}
                    style={({ pressed }) => [styles.moreRow, pressed && styles.pressed]}
                  >
                    <Text style={styles.moreText}>
                      {t('alma.workspaces.expandMoreThreads', '展开其余 {{count}} 条', {
                        count: hiddenCount
                      })}
                    </Text>
                    <ChevronRight size={13} color={colors.textMuted} strokeWidth={2} />
                  </Pressable>
                ) : null}
              </View>
            )
          })
        : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  card: {
    backgroundColor: colors.sheetGroup,
    borderRadius: 18,
    overflow: 'hidden'
  },
  repoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator
  },
  repoHeaderCollapsed: {
    borderBottomWidth: 0
  },
  repoIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  repoTitleCol: { flex: 1, minWidth: 0, gap: 2 },
  repoTitle: {
    fontSize: 14.5,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.textPrimary
  },
  repoMeta: {
    fontSize: 12,
    lineHeight: 15,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  badgeNeeds: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.agentQuestion,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badgeNeedsText: {
    fontSize: 10.5,
    lineHeight: 13,
    fontWeight: '700',
    color: colors.onAgentQuestion,
    fontVariant: ['tabular-nums']
  },
  statusDotWorking: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.agentDone
  },
  statusDotFailed: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.statusRed
  },
  addButton: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  branchDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator
  },
  branchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 2
  },
  branchTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textMuted
  },
  branchCount: {
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator
  },
  moreText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textMuted
  },
  pressed: { opacity: feedback.pressedOpacity }
}))
