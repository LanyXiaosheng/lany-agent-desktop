import { StyleSheet } from 'react-native'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const almaWorkspaceListStylesSheet = themedStyleSheet((colors) => ({
  scroll: {
    paddingHorizontal: spacing.lg + 2,
    paddingTop: spacing.xs,
    paddingBottom: 96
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
    gap: 10,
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
  // FolderGit2 sits at left 0dp with size 16dp → center is 8dp (7.25 + 0.75 = 8dp).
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
    gap: 3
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
    paddingVertical: 64,
    alignItems: 'center',
    gap: 14
  },
  emptyText: {
    fontSize: 14.5,
    color: colors.textMuted
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  emptyBtnText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: colors.textPrimary
  },
  pressed: { opacity: feedback.pressedOpacity }
}))
