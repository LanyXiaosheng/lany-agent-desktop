import { StyleSheet } from 'react-native'
import { feedback, radii, spacing, typography } from '../../../../theme/mobile-theme'
import {
  TRANSCRIPT_GLYPH_SLOT,
  TRANSCRIPT_TEXT_INDENT
} from '../messages/mobile-native-chat-message-styles'
import { themedStyleSheet } from '../../../../theme/themed-styles'

export const mobileNativeChatNoticeStylesSheet = themedStyleSheet((colors) => ({
  dividerLink: { textDecorationLine: 'underline' },
  onTextColumn: { marginLeft: TRANSCRIPT_TEXT_INDENT },
  commandOutput: {
    marginLeft: TRANSCRIPT_TEXT_INDENT,
    color: colors.textPrimary,
    fontFamily: typography.monoFamily
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    backgroundColor: colors.chatPanel,
    padding: spacing.md,
    gap: spacing.sm
  },
  compactCapsule: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    backgroundColor: colors.chatPanel,
    overflow: 'hidden'
  },
  compactErrorCapsule: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.noticeErrorBorder,
    borderRadius: 12,
    backgroundColor: colors.noticeErrorSurface,
    overflow: 'hidden'
  },
  compactWarningCapsule: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.agentQuestionTint,
    borderRadius: 12,
    backgroundColor: colors.agentQuestionTint,
    overflow: 'hidden'
  },
  compactMutedCapsule: {
    borderRadius: 12,
    overflow: 'hidden'
  },
  compactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  compactHeaderPressed: {
    opacity: feedback.pressedOpacity
  },
  compactHeadline: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    color: colors.textPrimary
  },
  compactCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    flexShrink: 0
  },
  compactCountText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  compactChevronWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0
  },
  compactToggleLabel: {
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.textMuted
  },
  compactDetailBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 6
  },
  compactFullText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textSecondary
  },
  compactActions: {
    paddingHorizontal: 11,
    paddingBottom: 9
  },
  planTitle: {
    color: colors.textPrimary,
    fontSize: typography.bodySize,
    fontWeight: '600'
  },
  toneCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: TRANSCRIPT_TEXT_INDENT - TRANSCRIPT_GLYPH_SLOT
  },
  toneFill: {
    paddingLeft: spacing.xs - StyleSheet.hairlineWidth,
    gap: spacing.xsm
  },
  toneIcon: {
    width: TRANSCRIPT_GLYPH_SLOT,
    alignItems: 'center',
    marginTop: 3
  },
  line: {
    color: colors.textPrimary
  },
  toneText: {
    flex: 1
  },
  action: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs
  },
  statusLine: {
    marginTop: spacing.xs
  },
  pillRadius: {
    borderRadius: radii.pill
  }
}))

export function noticeToneCardStyle(
  styles: ReturnType<typeof mobileNativeChatNoticeStylesSheet.resolve>,
  tone: 'warning' | 'error' | 'notice',
  muted: boolean
) {
  if (muted) {
    return styles.compactMutedCapsule
  }
  if (tone === 'error') {
    return styles.compactErrorCapsule
  }
  if (tone === 'warning') {
    return styles.compactWarningCapsule
  }
  return styles.compactCapsule
}
