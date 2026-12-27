import { useContext } from 'react'
import { Platform, StyleSheet, type ViewStyle } from 'react-native'
import * as Chat from '../../../../../../src/shared/native-chat/native-chat-types'
import {
  MobileNativeChatBotIdentityContext,
  useMobileNativeChatBotAnswers
} from '../../mobile-native-chat-bot-identity'
import { feedback, radii, spacing, type, typography } from '../../../../theme/mobile-theme'
import { themedStyleSheet } from '../../../../theme/themed-styles'

export function isRichBotDeliveryBlocks(blocks: readonly Chat.NativeChatBlock[]): boolean {
  let totalChars = 0
  let totalLines = 0
  for (const block of blocks) {
    if (Chat.isImageRefBlock(block)) {
      return true
    }
    if (Chat.isTextBlock(block)) {
      const text = block.text
      totalChars += text.length
      if (text.includes('```') || /^\s{0,3}(?:#{1,3}\s|\|.+\|)/m.test(text)) {
        return true
      }
      totalLines += text.split('\n').length
    }
  }
  return totalChars > 240 || totalLines >= 6
}

type BotDialogueStyleSet = {
  readonly content: ViewStyle
  readonly userBubble: ViewStyle
  readonly botUserBubble: ViewStyle
  readonly botAssistantBubble: ViewStyle
  readonly botAssistantBubbleGroup: ViewStyle
  readonly botDeliveryCard: ViewStyle
  readonly botDeliveryCardGroup: ViewStyle
}

export function useMobileBotDialogueStyles(
  styles: BotDialogueStyleSet,
  message: Pick<Chat.NativeChatMessage, 'role'>,
  blocks: readonly Chat.NativeChatBlock[],
  hasAgentFrom: boolean
) {
  const isBotDialogue = useMobileNativeChatBotAnswers()
  const botIdentity = useContext(MobileNativeChatBotIdentityContext)
  const isUser = message.role === 'user' && !hasAgentFrom
  const isBotProse =
    isBotDialogue && message.role === 'assistant' && !hasAgentFrom && blocks.length > 0
  const isRich = isBotProse && isRichBotDeliveryBlocks(blocks)
  const isGroupBot = botIdentity?.showName === true
  return {
    bubbleStyle: [
      styles.content,
      isUser && (isBotDialogue ? styles.botUserBubble : styles.userBubble)
    ],
    assistantProseStyle: isBotProse
      ? isRich
        ? [styles.botDeliveryCard, isGroupBot && styles.botDeliveryCardGroup]
        : [styles.botAssistantBubble, isGroupBot && styles.botAssistantBubbleGroup]
      : undefined
  }
}

export const TEXT_SIZE = 15.5
export const CHAT_PROSE_SCALE = 1.18

/** Pinch-zoomed type keeps its leading, so zoomed lines never overlap. */
export function scaledType(size: number, fontScale: number, leading = 7.5) {
  return { fontSize: size * fontScale, lineHeight: (size + leading) * fontScale }
}
export const MONO_SIZE = 13

function scaledRole({ fontSize, lineHeight }: { fontSize: number; lineHeight: number }) {
  return (fontScale: number) => scaledType(fontSize, fontScale, lineHeight - fontSize)
}
/** A status row's words: updates, mail, tools, thinking and the working line. */
export const chatRowType = scaledRole(type.chatRow)
/** Times and captions beside those words. */
export const chatMetaType = scaledRole(type.chatMeta)
/** Larger text drops previews, which would cut to stubs. */
export const PREVIEW_MAX_SCALE = 1.5

/** A turn line (status, tool run, thinking, live line): 32 pt tall. */
export const TURN_LINE_HEIGHT = spacing.xxl
/** A turn line's 44 pt target that still lays out at 32: 6 pt of padding pulled back by the margin. */
export const turnLineHit = {
  minHeight: TURN_LINE_HEIGHT + spacing.xsm * 2,
  marginVertical: -spacing.xsm,
  paddingVertical: spacing.xsm
} as const
/** The same for a bare 20 pt line, which still lays out at 20. */
export const noticeLineHit = {
  minHeight: 44,
  justifyContent: 'center',
  paddingVertical: spacing.md,
  marginVertical: -spacing.md
} as const
/** Every glyph line's glyph fills this slot on the prose edge, so glyphs and prose share one rail... */
export const TRANSCRIPT_GLYPH_SLOT = spacing.lg
/** Bot turn headers show a 24 pt animated mini-bot so pixel eyes and accessories read crisply. */
export const BOT_TURN_AVATAR_SLOT = 24
/** Left gutter aligning a group bot's dialogue bubble cleanly underneath its name. */
export const BOT_GROUP_BUBBLE_INDENT = 32
/** ...and its words start this far past the edge, so every line shares one text column. */
export const TRANSCRIPT_TEXT_INDENT = TRANSCRIPT_GLYPH_SLOT + spacing.sm
/** Every disclosure chevron on a transcript line, after its words. */
export const TRANSCRIPT_CHEVRON_SIZE = 14

/** Scales a transcript glyph with text zoom without crossing the glyph column. */
export function scaledTranscriptGlyphSize(fontScale: number, size = 16): number {
  return Math.min(TRANSCRIPT_GLYPH_SLOT, Math.round(size * fontScale))
}

export const stylesSheet = themedStyleSheet((colors) => ({
  // No space above or below: the list sets the gap between rows (mobile-native-chat-row-gaps).
  row: {
    paddingHorizontal: spacing.lg
  },
  rowUser: {
    alignItems: 'flex-end'
  },
  content: {
    maxWidth: '100%'
  },
  // What leads a row: the agent's runs of words sit a paragraph apart, a bubble's images and text closer.
  lead: { gap: spacing.md },
  leadUser: { gap: spacing.sm },
  userBubble: {
    maxWidth: '86%',
    backgroundColor: colors.chatUserSurface,
    borderWidth: 1,
    borderColor: colors.chatUserBorder,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOpacity: 0.03,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 1 }
      },
      default: {}
    })
  },
  // Signature Obsidian Ink & Porcelain Bot Dialogue bubbles (1-on-1 Bot chats & Bot groups).
  botUserBubble: {
    maxWidth: '84%',
    backgroundColor: colors.botUserBubbleSurface,
    borderWidth: 1,
    borderColor: colors.botUserBubbleBorder,
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOpacity: 0.14,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 }
      },
      android: {
        elevation: 2
      },
      default: {}
    })
  },
  botAssistantBubble: {
    alignSelf: 'flex-start',
    maxWidth: '92%',
    backgroundColor: colors.botAssistantBubbleSurface,
    borderWidth: 1,
    borderColor: colors.botAssistantBubbleBorder,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOpacity: 0.03,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 }
      },
      default: {}
    })
  },
  botAssistantBubbleGroup: {
    marginLeft: BOT_GROUP_BUBBLE_INDENT,
    maxWidth: '88%'
  },
  botDeliveryCard: {
    alignSelf: 'stretch',
    backgroundColor: colors.botDeliveryCardSurface,
    borderWidth: 1,
    borderColor: colors.botDeliveryCardBorder,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOpacity: 0.04,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 2 }
      },
      default: {}
    })
  },
  botDeliveryCardGroup: {
    marginLeft: BOT_GROUP_BUBBLE_INDENT
  },
  hostNotice: {
    color: colors.textMuted
  },
  reasoning: {
    opacity: 0.7,
    // Starts under the headline, on the glyph lines' text column.
    paddingLeft: TRANSCRIPT_TEXT_INDENT
  },
  // Exactly 32 pt: inside a tool run it sits flush against other lines, so a padded target would
  // take their taps.
  reasoningToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TRANSCRIPT_TEXT_INDENT - TRANSCRIPT_GLYPH_SLOT,
    minHeight: TURN_LINE_HEIGHT
  },
  glyphSlot: {
    width: TRANSCRIPT_GLYPH_SLOT,
    alignItems: 'center',
    justifyContent: 'center'
  },
  reasoningPressed: {
    opacity: feedback.pressedOpacity
  },
  reasoningHeadline: {
    color: colors.textSecondary,
    flexShrink: 1
  },
  reasoningCaretOpen: {
    transform: [{ rotate: '90deg' }]
  },
  // Every disclosure chevron sits at its row's end, past the words.
  rowEnd: {
    marginLeft: 'auto'
  },
  reasoningBody: {
    maxHeight: 240
  },
  agentMessage: {
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.borderSubtle
  },
  agentAttribution: {
    color: colors.textMuted,
    fontSize: typography.metaSize
  },
  // Same gap as the tool rows' icon and sentence, between the time and its actions.
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  // Read by screen readers, takes no room on screen: 1 pt, since a zero-size element may be skipped.
  screenReaderOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden'
  },
  metaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.sm
  },
  unsentNotice: {
    maxWidth: '88%',
    marginTop: spacing.xs,
    color: colors.statusRed,
    fontSize: typography.metaSize
  },
  showFull: {
    alignSelf: 'flex-start',
    paddingTop: spacing.xs
  },
  showFullText: {
    color: colors.textMuted,
    fontSize: typography.metaSize,
    fontWeight: '600'
  },
  imageRef: {
    color: colors.textSecondary,
    fontSize: TEXT_SIZE
  },
  imageThumb: {
    width: 200,
    height: 150,
    borderRadius: radii.surface,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  }
}))
