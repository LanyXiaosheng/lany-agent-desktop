import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const almaListsHubStylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1, backgroundColor: colors.groupedPage },
  rootWhite: { backgroundColor: colors.bgBase },
  header: { paddingTop: 4, paddingBottom: 2, backgroundColor: colors.groupedPage, gap: 7 },
  headerWhite: { backgroundColor: colors.bgBase },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.lg },
  hostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill
  },
  hostDot: { width: 7, height: 7, borderRadius: radii.pill },
  hostName: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
    color: colors.textSecondary,
    flexShrink: 1
  },
  segmentRow: {
    paddingHorizontal: spacing.lg,
    alignItems: 'center'
  },
  subTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: spacing.lg,
    paddingTop: 0
  },
  subTabText: { fontSize: 14.5, lineHeight: 20, fontWeight: '500', color: colors.unpickedTitle },
  subTabTextActive: { color: colors.textPrimary, fontWeight: '700' },
  body: { flex: 1 },
  pressed: { opacity: feedback.pressedOpacity, transform: [{ scale: 0.96 }] }
}))
