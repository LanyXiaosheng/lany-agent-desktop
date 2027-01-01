import { StyleSheet } from 'react-native'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const almaWorkspaceListStylesSheet = themedStyleSheet((colors) => ({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 96,
    gap: spacing.md
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  modeSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill
  },
  modeChipActive: { backgroundColor: colors.bgBase },
  modeChipText: { fontSize: 12.5, lineHeight: 16, fontWeight: '500', color: colors.textMuted },
  modeChipTextActive: { color: colors.textPrimary, fontWeight: '600' },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  filterChipActive: { backgroundColor: colors.accentBlue },
  filterChipText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums']
  },
  filterChipTextActive: { color: colors.onAccent },
  bucket: { gap: 6 },
  bucketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    paddingHorizontal: 4
  },
  bucketLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.textSecondary
  },
  groupList: { gap: 10 },
  card: {
    backgroundColor: colors.sheetGroup,
    borderRadius: 18,
    overflow: 'hidden'
  },
  wsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator
  },
  wsHeaderCollapsed: { borderBottomWidth: 0 },
  wsIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  wsTitleCol: { flex: 1, minWidth: 0, gap: 1 },
  wsTitle: { fontSize: 14, lineHeight: 18, fontWeight: '600', color: colors.textPrimary },
  wsRepo: { fontSize: 11.5, lineHeight: 14, color: colors.textMuted },
  wsBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.agentQuestion,
    alignItems: 'center',
    justifyContent: 'center'
  },
  wsBadgeText: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
    color: colors.onAgentQuestion,
    fontVariant: ['tabular-nums']
  },
  wsCount: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  emptyCard: {
    paddingVertical: 38,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: colors.sheetGroup,
    alignItems: 'center',
    gap: 12
  },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  emptyActionText: { fontSize: 13.5, fontWeight: '600', color: colors.accentBlue },
  footerActions: { gap: 2, paddingTop: 2 },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9
  },
  footerText: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  pressed: { opacity: feedback.pressedOpacity }
}))
