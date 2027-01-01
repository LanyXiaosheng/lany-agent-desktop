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
  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  chipScroll: {
    flex: 1,
    minWidth: 0
  },
  chipStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 1
  },
  projectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 168,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.sheetGroup,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  projectChipActive: {
    backgroundColor: colors.surfaceBright,
    borderColor: colors.surfaceBright
  },
  projectChipAttentionActive: {
    backgroundColor: colors.accentBlue,
    borderColor: colors.accentBlue
  },
  projectChipFailedActive: {
    backgroundColor: colors.statusRed,
    borderColor: colors.statusRed
  },
  projectChipText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textSecondary
  },
  projectChipTextActive: {
    color: colors.bgBase,
    fontWeight: '600'
  },
  projectChipAttentionTextActive: {
    color: colors.onAccent,
    fontWeight: '600'
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    flexShrink: 0
  },
  viewToggleText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textSecondary
  },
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
