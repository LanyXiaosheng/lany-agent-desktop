import { StyleSheet } from 'react-native'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const almaWorkspaceListStylesSheet = themedStyleSheet((colors) => ({
  scroll: {
    paddingHorizontal: spacing.lg + 2,
    paddingTop: spacing.xs,
    paddingBottom: 96
  },
  modeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
    paddingBottom: 6
  },
  modeTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  modeChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'transparent'
  },
  modeChipActive: {
    backgroundColor: colors.bgRaised
  },
  modeChipText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textMuted
  },
  modeChipTextActive: {
    fontWeight: '600',
    color: colors.textPrimary
  },
  modeMeta: {
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  projectList: {
    paddingTop: 4
  },
  bucketDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
    marginTop: 10,
    marginBottom: 4
  },
  bucketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 8
  },
  bucketLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textMuted
  },
  bucketBody: {
    gap: 2
  },
  repoGroup: {
    marginBottom: 4
  },
  repoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9
  },
  repoTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.textPrimary
  },
  repoCountBadge: {
    minWidth: 20,
    height: 19,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  repoCountText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums']
  },
  // FolderGit2 sits at left 0dp with size 16dp -> center is 8dp (7.25 + 0.75 = 8dp).
  railWrap: {
    marginLeft: 7.25,
    paddingLeft: 16,
    borderLeftWidth: 1.5,
    borderLeftColor: colors.borderSubtle,
    gap: 2,
    marginBottom: 6
  },
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9
  },
  threadMain: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  threadTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  threadTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '500',
    color: colors.textPrimary
  },
  livePill: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  livePillText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600'
  },
  threadTime: {
    fontSize: 12.5,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  threadDirRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    gap: 6,
    minWidth: 0
  },
  dirChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: colors.bgRaised,
    maxWidth: '64%'
  },
  dirChipText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    color: colors.textSecondary,
    flexShrink: 1
  },
  branchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
    minWidth: 0
  },
  branchChipText: {
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.textMuted,
    flexShrink: 1
  },
  threadSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0
  },
  threadSub: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted
  },
  emptyWrap: {
    paddingVertical: 52,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: 10
  },
  emptyTitle: {
    marginTop: 4,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center'
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    textAlign: 'center'
  },
  emptyBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  emptyBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary
  },
  pressed: { opacity: feedback.pressedOpacity }
}))
