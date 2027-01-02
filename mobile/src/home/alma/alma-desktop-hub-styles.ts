import { StyleSheet } from 'react-native'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const almaDesktopHubStylesSheet = themedStyleSheet((colors) => ({
  section: {
    marginBottom: spacing.md
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  sectionTitle: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textSecondary
  },
  ratioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  ratioDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill
  },
  ratioText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums']
  },
  pairChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  pairChipText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textPrimary
  },
  hostCardGroup: {
    backgroundColor: colors.bgBase,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    overflow: 'hidden'
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13
  },
  hostIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  hostIconTileSelected: {
    borderWidth: 1,
    borderColor: colors.accentBlue
  },
  hostBody: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  hostTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  hostName: {
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    flexShrink: 1
  },
  routeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  routeText: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '600',
    color: colors.textSecondary
  },
  hostMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  statusDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: radii.pill,
    flexShrink: 0
  },
  hostMetaText: {
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.textMuted,
    flex: 1,
    minWidth: 0
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    flexShrink: 0
  },
  actionPillText: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '600',
    color: colors.textPrimary
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 64,
    backgroundColor: colors.separator
  },
  emptyCard: {
    backgroundColor: colors.bgBase,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    paddingVertical: 28,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: 8
  },
  emptyTitle: {
    marginTop: 4,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.textPrimary
  },
  emptySub: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    textAlign: 'center'
  },
  emptyCta: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceBright
  },
  emptyCtaText: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.bgBase
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
