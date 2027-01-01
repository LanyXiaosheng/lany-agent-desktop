import { Pressable, StyleSheet, Text, View } from 'react-native'
import { agentStatusGroup, type AgentListRow } from '../../agents/agent-list-rows'
import { agentListPreview } from '../../agents/agent-list-row-text'
import { AgentSpinner, type AgentSpinnerStatus } from '../../agents/presentation/AgentSpinner'
import { MobileAgentIcon } from '../../components/icons/MobileAgentIcon'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { AgentDotState } from '../../worktree/agent-lineage/agent-row-display'
import { cleanPreviewText, formatRelativeTimeZh } from './alma-lists-recent-model'

const SPINNER_STATUS: Record<AgentDotState, AgentSpinnerStatus> = {
  working: 'working',
  monitoring: 'monitoring',
  blocked: 'blocked',
  waiting: 'waiting',
  permission: 'permission',
  failed: 'failed',
  done: 'done',
  interrupted: 'interrupted',
  unconfirmed: 'unconfirmed',
  idle: 'inactive',
  unverifiable: 'inactive'
}

export function AlmaWorkspaceThreadRow({
  row,
  nowMs,
  showDivider,
  showWorkspaceTag,
  onOpen
}: {
  row: AgentListRow
  nowMs: number
  showDivider: boolean
  showWorkspaceTag: boolean
  onOpen: (row: AgentListRow) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const group = agentStatusGroup(row.dotState)
  const preview = cleanPreviewText(agentListPreview(row.entry.agent, group, row.title))
  const rel = formatRelativeTimeZh(row.timeAt, nowMs)
  const badge =
    group === 'needs-you'
      ? { label: t('alma.agents.badgeNeedsYou', '待处理'), tone: 'needs' as const }
      : group === 'failed'
        ? { label: t('alma.agents.badgeFailed', '异常'), tone: 'failed' as const }
        : group === 'working'
          ? { label: t('alma.agents.badgeWorking', '运行中'), tone: 'working' as const }
          : null

  return (
    <>
      {showDivider ? <View style={styles.separator} /> : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          triggerSelection()
          onOpen(row)
        }}
        style={({ pressed }) => [styles.agentRow, pressed && styles.pressed]}
      >
        <View style={styles.spinnerSlot}>
          <AgentSpinner status={SPINNER_STATUS[row.dotState]} />
        </View>
        <View style={styles.agentBody}>
          <View style={styles.agentTop}>
            <Text style={styles.agentTitle} numberOfLines={1}>
              {row.title}
            </Text>
            {badge ? (
              <View
                style={[
                  styles.statusChip,
                  badge.tone === 'needs'
                    ? styles.statusChipNeeds
                    : badge.tone === 'failed'
                      ? styles.statusChipFailed
                      : styles.statusChipWorking
                ]}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    badge.tone === 'needs'
                      ? styles.statusChipTextNeeds
                      : badge.tone === 'failed'
                        ? styles.statusChipTextFailed
                        : styles.statusChipTextWorking
                  ]}
                >
                  {badge.label}
                </Text>
              </View>
            ) : null}
            {rel ? <Text style={styles.agentTime}>{rel}</Text> : null}
          </View>
          <View style={styles.agentMetaRow}>
            {row.entry.agent.agentType ? (
              <MobileAgentIcon agentId={row.entry.agent.agentType} size={12} />
            ) : null}
            {showWorkspaceTag && (row.entry.workspaceName || row.entry.repo) ? (
              <Text style={styles.wsInlineTag} numberOfLines={1}>
                {row.entry.workspaceName || row.entry.repo}
              </Text>
            ) : null}
            {preview ? (
              <Text style={styles.agentSub} numberOfLines={1}>
                {preview}
              </Text>
            ) : !showWorkspaceTag ? (
              <Text style={styles.agentSub} numberOfLines={1}>
                {t('alma.agents.noPreview', '点击查看对话')}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  agentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11
  },
  spinnerSlot: {
    width: 16,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center'
  },
  agentBody: { flex: 1, minWidth: 0, gap: 3 },
  agentTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  agentTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  statusChip: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: radii.pill },
  statusChipNeeds: { backgroundColor: colors.bgRaised },
  statusChipFailed: { backgroundColor: colors.noticeErrorSurface },
  statusChipWorking: { backgroundColor: colors.bgRaised },
  statusChipText: { fontSize: 10.5, lineHeight: 13, fontWeight: '600' },
  statusChipTextNeeds: { color: colors.agentQuestionText },
  statusChipTextFailed: { color: colors.statusRed },
  statusChipTextWorking: { color: colors.accentBlue },
  agentTime: {
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  agentMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  wsInlineTag: {
    maxWidth: 108,
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '500',
    color: colors.textMuted
  },
  agentSub: { flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 17, color: colors.textSecondary },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 40,
    backgroundColor: colors.separator
  },
  pressed: { opacity: feedback.pressedOpacity }
}))
