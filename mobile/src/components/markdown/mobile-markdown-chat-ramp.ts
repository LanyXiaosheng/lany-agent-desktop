import { spacing, type } from '../../theme/mobile-theme'
import { themedStyles } from '../../theme/themed-styles'
import { stylesSheet } from './mobile-markdown-styles'

// Crisp, scannable mobile chat scale (15.5/23.5) matching Real Alma's calm editorial rhythm.
const CHAT_BODY = 15.5
const chatText = { fontSize: CHAT_BODY, lineHeight: 23.5 }

/** The chat's ramp on the same styles: prose at 15.5/23.5, headings step up cleanly,
 *  and inline code stays visually quieter than body prose. */
export const chatStylesSheet = themedStyles((_colors, scheme) => {
  const base = stylesSheet.resolve(scheme)
  const inlineCodeFill = scheme === 'dark' ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.055)'
  return {
    ...base,
    root: { gap: 10 },
    paragraph: { ...base.paragraph, ...chatText },
    heading: { ...base.heading, ...chatText, fontWeight: '600' as const },
    headingLarge: { ...type.detailTitle, fontSize: 17, lineHeight: 24 },
    headingTitle: { ...type.chatHeading1, fontSize: 18.5, lineHeight: 25 },
    // Clean breathing room above a heading without over-inflating vertical scroll.
    headingSpacing: { marginTop: 6, marginBottom: -2 },
    inlineCode: {
      ...base.inlineCode,
      fontSize: 13.5,
      backgroundColor: inlineCodeFill
    },
    sup: { ...base.sup, fontSize: type.chatMeta.fontSize },
    sub: { ...base.sub, fontSize: type.chatMeta.fontSize },
    quoteText: { ...base.quoteText, ...chatText },
    codeText: { ...base.codeText, fontSize: 13, lineHeight: 19 },
    tableCell: {
      ...base.tableCell,
      fontSize: 13.5,
      lineHeight: 19,
      paddingHorizontal: spacing.sm,
      paddingVertical: 6
    },
    list: { gap: 6 },
    calloutTitleText: { ...base.calloutTitleText, fontSize: CHAT_BODY },
    markerIcon: { width: CHAT_BODY },
    listMarker: { ...base.listMarker, ...chatText },
    listText: { ...base.listText, ...chatText }
  }
})

export type MarkdownRamp = 'compact' | 'chat'
