import { ChevronDown, ChevronRight, FolderGit2, GitBranch } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { agentStatusGroup, type AgentListRow } from '../../agents/agent-list-rows'
import { agentListPreview } from '../../agents/agent-list-row-text'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { cleanPreviewText, formatRelativeTimeZh } from './alma-lists-recent-model'
import { almaWorkspaceListStylesSheet as stylesSheet } from './alma-workspace-list-styles'

export type WorkspaceRepoGroup = {
  key: string
  repoName: string
  rows: AgentListRow[]
}

export function repoLabelOf(row: AgentListRow): string {
  return row.entry.repo.trim() || row.entry.workspaceName.trim() || 'Workspace'
}

function branchLabelOf(row: AgentListRow, repoName: string): string {
  const candidate = (row.entry.branch || row.entry.workspaceName || '').trim()
  return candidate && candidate !== repoName ? candidate : ''
}

export function groupRowsByRepo(
  prefix: string,
  rows: readonly AgentListRow[]
): WorkspaceRepoGroup[] {
  const byRepo = new Map<string, { repoName: string; rows: AgentListRow[] }>()
  const order: string[] = []
  for (const row of rows) {
    const repoName = repoLabelOf(row)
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
    return { key: `${prefix}:${key}`, repoName: entry.repoName, rows: entry.rows }
  })
}

export function WorkspaceThreadLine({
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
  const repoName = repoLabelOf(row)
  const branchName = branchLabelOf(row, repoName)
  const showRepoBadge = !nested
  const showBranchBadge = branchName.length > 0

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

        {showRepoBadge || showBranchBadge ? (
          <View style={styles.threadDirRow}>
            {showRepoBadge ? (
              <View style={styles.dirChip}>
                <FolderGit2 size={11.5} color={colors.textSecondary} strokeWidth={1.8} />
                <Text style={styles.dirChipText} numberOfLines={1}>
                  {repoName}
                </Text>
              </View>
            ) : null}
            {showBranchBadge ? (
              <View style={styles.branchChip}>
                <GitBranch size={10.5} color={colors.textMuted} strokeWidth={1.8} />
                <Text style={styles.branchChipText} numberOfLines={1}>
                  {branchName}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.threadSubRow}>
          {row.entry.agent.agentType ? (
            <MobileAgentIcon agentId={row.entry.agent.agentType} size={12} />
          ) : null}
          <Text style={styles.threadSub} numberOfLines={1}>
            {preview || t('alma.agents.noPreview', '点击查看对话')}
          </Text>
        </View>
      </View>
      <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.6} />
    </Pressable>
  )
}

export function WorkspaceRepoGroupSection({
  group,
  nowMs,
  open,
  onToggle,
  onOpen
}: {
  group: WorkspaceRepoGroup
  nowMs: number
  open: boolean
  onToggle: (key: string) => void
  onOpen: (row: AgentListRow) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  return (
    <View style={styles.repoGroup}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => onToggle(group.key)}
        style={({ pressed }) => [styles.repoHeader, pressed && styles.pressed]}
      >
        <FolderGit2 size={16} color={colors.textSecondary} strokeWidth={1.7} />
        <Text style={styles.repoTitle} numberOfLines={1}>
          {group.repoName}
        </Text>
        <View style={styles.repoCountBadge}>
          <Text style={styles.repoCountText}>{group.rows.length}</Text>
        </View>
        {open ? (
          <ChevronDown size={15} color={colors.textMuted} strokeWidth={1.6} />
        ) : (
          <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.6} />
        )}
      </Pressable>

      {open ? (
        <View style={styles.railWrap}>
          {group.rows.map((row) => (
            <WorkspaceThreadLine key={row.key} row={row} nowMs={nowMs} nested onOpen={onOpen} />
          ))}
        </View>
      ) : null}
    </View>
  )
}
