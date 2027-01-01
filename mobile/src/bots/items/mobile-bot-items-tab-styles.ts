import { StyleSheet } from 'react-native'
import { feedback, radii, spacing, typography } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const mobileBotItemsTabStylesSheet = themedStyleSheet((colors) => ({
  unseen: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.textPrimary
  },
  fresh: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  freshText: { fontSize: typography.metaSize, color: colors.textPrimary },
  dimmed: { opacity: feedback.disabledOpacity },
  failed: { marginBottom: spacing.sm },
  foldedCard: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 15,
    borderRadius: 16,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  foldedTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  foldedCountPill: {
    minWidth: 20,
    height: 19,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  foldedCountText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums']
  },
  foldedSpacer: { flex: 1 },
  groupCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  }
}))
