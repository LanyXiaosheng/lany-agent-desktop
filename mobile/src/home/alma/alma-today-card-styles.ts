import { StyleSheet } from 'react-native'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const almaTodayCardStylesSheet = themedStyleSheet((colors) => ({
  cardOuter: {
    marginHorizontal: spacing.lg,
    marginBottom: 10
  },
  swipeClip: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  card: {
    backgroundColor: colors.bgBase,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 15,
    paddingVertical: 13,
    gap: 7
  },
  cardInSwipe: {
    borderRadius: 0,
    borderWidth: 0
  },
  cardStale: {
    opacity: 0.55
  },
  cardPressed: {
    opacity: feedback.pressedOpacity
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill
  },
  statusPillText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600'
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.accentBlue,
    marginTop: 7,
    flexShrink: 0
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '500',
    letterSpacing: -0.2,
    color: colors.textPrimary
  },
  titleStrong: {
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: colors.textPrimary
  },
  time: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
    flexShrink: 0,
    fontVariant: ['tabular-nums']
  },
  preview: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.textSecondary
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2
  },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    flexShrink: 1,
    minWidth: 0
  },
  sourceText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textSecondary,
    flexShrink: 1
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 10,
    paddingRight: 7,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    flexShrink: 0
  },
  ctaText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textPrimary
  }
}))
