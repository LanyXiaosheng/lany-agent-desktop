import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet } from '../../theme/themed-styles'

export const almaListsHubStylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1, backgroundColor: colors.groupedPage },
  header: { paddingTop: 6, paddingBottom: 4, backgroundColor: colors.groupedPage, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.lg },
  hostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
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
  pillarTrack: {
    marginHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  pillarItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: radii.pill
  },
  pillarItemActive: { backgroundColor: colors.bgBase },
  pillarLabel: { fontSize: 14, lineHeight: 18, fontWeight: '500', color: colors.textMuted },
  pillarLabelActive: { color: colors.textPrimary, fontWeight: '700' },
  subTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: spacing.lg,
    paddingTop: 2
  },
  subTabText: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: colors.unpickedTitle },
  subTabTextActive: { color: colors.textPrimary, fontWeight: '700' },
  body: { flex: 1 },
  pressed: { opacity: feedback.pressedOpacity }
}))
