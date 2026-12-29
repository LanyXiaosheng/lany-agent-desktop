import { BOT_GROUP_BUBBLE_INDENT } from '../session/native-chat/transcript/messages/mobile-native-chat-message-styles'
import { radii, spacing, typography } from '../theme/mobile-theme'
import { themedStyleSheet } from '../theme/themed-styles'
export const groupStylesSheet = themedStyleSheet((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bgBase },
  // The drawer's 16 pt side inset is the sheet's: the field and groups sit on it.
  nameField: { paddingVertical: spacing.md },
  picture: { alignItems: 'center', paddingTop: spacing.md },
  emptyPictureOver: { position: 'absolute', top: spacing.md },
  checkSpace: { width: 17 },
  remote: { marginTop: spacing.lg },
  // The 96pt picture's slot with desktop's empty face: a 20/28 dashed circle in the middle.
  emptyPicture: {
    width: 68,
    height: 68,
    margin: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  suggestion: { paddingTop: spacing.sm },
  notice: { color: colors.textSecondary, fontSize: typography.metaSize, padding: spacing.md },
  // Chat rows draw no space around themselves, so a turn spaces its header, Porcelain bubble and time line.
  turn: { paddingTop: 14, paddingBottom: spacing.xs, gap: 4 },
  // Consecutive messages from the same bot group tightly at 4dp (Alma BotIMChat cadence).
  turnGrouped: { paddingTop: 4 },
  // A chat row's time line, aligned under the indented group reply bubble with Reply in a 24pt box.
  turnMeta: {
    paddingLeft: spacing.lg + BOT_GROUP_BUBBLE_INDENT,
    paddingRight: spacing.lg,
    paddingBottom: spacing.xs
  },
  // Tucked cleanly right below the Porcelain bubble or Markdown card.
  turnMetaUnderRow: { marginTop: 0 },
  metaButton: {
    width: 24,
    height: 24,
    marginLeft: -5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control
  },
  turnNotice: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  metaPressed: { backgroundColor: colors.bgRaised },
  transcript: { paddingVertical: spacing.md },
  label: { color: colors.textSecondary, fontSize: typography.metaSize },
  grow: { flex: 1 },
  repliesSlot: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  centered: { textAlign: 'center' }
}))
