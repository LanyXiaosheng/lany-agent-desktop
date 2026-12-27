import type { TextStyle } from 'react-native'
import { themedStyles } from '../../theme/themed-styles'

export type MarkdownTone = {
  text: TextStyle | null
  secondary: TextStyle | null
  link: TextStyle | null
  inlineCode: TextStyle | null
  /** Headings, where they differ from `text`. */
  heading?: TextStyle | null
  /** Mention & slash-command overrides (e.g. borderless cobalt inside the tinted user bubble). */
  mention?: TextStyle | null
  slashCommand?: TextStyle | null
}

export type MarkdownToneName =
  | 'default'
  | 'userMessage'
  | 'botUserMessage'
  | 'reply'
  | 'strong'
  | 'medium'
  | 'muted'
  | 'quiet'

export const DEFAULT_MARKDOWN_TONE: MarkdownTone = {
  text: null,
  secondary: null,
  link: null,
  inlineCode: null
}

/** Colours and weight over the styles above, for one surface. The default tone overrides nothing. */
export const markdownTonesSheet = themedStyles(
  (colors): Record<MarkdownToneName, MarkdownTone> => ({
    default: DEFAULT_MARKDOWN_TONE,
    // A card's title: the question an agent asks.
    strong: { text: { fontWeight: '600' }, secondary: null, link: null, inlineCode: null },
    // The answer card's question: body size, lighter than its options' bold labels.
    medium: { text: { fontWeight: '500' }, secondary: null, link: null, inlineCode: null },
    // Settled text beside a receipt's muted answer.
    muted: { ...DEFAULT_MARKDOWN_TONE, text: { color: colors.textMuted } },
    // Text under the heading it follows, such as an item's description under its title.
    quiet: { ...DEFAULT_MARKDOWN_TONE, text: { color: colors.textSecondary } },
    // An agent's reply in the chat: desktop's softer strong chat foreground, headings at full strength.
    reply: {
      text: { color: colors.chatForegroundStrong },
      secondary: null,
      link: null,
      inlineCode: null,
      heading: { color: colors.textPrimary }
    },
    // Desktop's user bubble strengthens text; keywords keep clean cobalt without nested background clash.
    userMessage: {
      ...DEFAULT_MARKDOWN_TONE,
      text: { color: colors.chatForegroundStrong },
      mention: { color: colors.mentionText, fontWeight: '600', backgroundColor: 'transparent' },
      slashCommand: { color: colors.skillToken, fontWeight: '600', backgroundColor: 'transparent' }
    },
    // Signature Obsidian Ink bot dialogue user bubble: crisp porcelain text with luminous ice-sky mentions.
    botUserMessage: {
      text: { color: colors.botUserBubbleText },
      secondary: { color: 'rgba(248, 250, 252, 0.72)' },
      link: { color: colors.botUserBubbleMention },
      inlineCode: {
        color: colors.botUserBubbleText,
        backgroundColor: 'rgba(255, 255, 255, 0.12)'
      },
      mention: {
        color: colors.botUserBubbleMention,
        fontWeight: '600',
        backgroundColor: colors.botUserBubbleMentionBg
      },
      slashCommand: {
        color: colors.botUserBubbleMention,
        fontWeight: '600',
        backgroundColor: colors.botUserBubbleMentionBg
      }
    }
  })
)
