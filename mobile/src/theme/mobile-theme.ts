import { buildMobileThemePalettes } from './mobile-theme-presets'
export {
  concentricRadius,
  feedback,
  layout,
  pressedStyle,
  radii,
  spacing,
  type,
  typography
} from './mobile-theme-tokens'

// Desktop's main.css tokens per scheme; keep mobile on these instead of introducing inline colors.

export type MobileColorScheme = 'light' | 'dark'
export type MobileThemeStyle = 'liquid' | 'porcelain' | 'obsidian'

const darkColors = {
  // Magpie × Porcelain dark tokens (aligned with Alma Theme.kt & Lany Obsidian Prism)
  bgBase: '#14161b',
  bgPanel: '#1c1f26',
  bgRaised: '#252832',
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  // Hairlines between rows; borderSubtle stays for card edges.
  separator: 'rgba(255, 255, 255, 0.07)',
  editorSurface: '#1c1f26',
  // Sheets sit a step above the screen, their groups a step above the sheet (the desktop's sidebar and secondary).
  sheetSurface: '#1c1f26',
  sheetGroup: '#252832',
  // A page of grouped rows (Settings & Lists): deep obsidian-graphite in dark.
  groupedPage: '#14161b',
  // Alma floating liquid frosted chrome surfaces (airy translucency + crisp legibility).
  glassSurface: 'rgba(24, 28, 38, 0.72)',
  glassSurfaceStrong: 'rgba(26, 30, 42, 0.82)',
  glassBorder: 'rgba(255, 255, 255, 0.12)',
  glassPill: 'rgba(255, 255, 255, 0.08)',
  glassPillActive: 'rgba(46, 52, 68, 0.94)',
  unpickedTitle: '#5f5f68',
  // A translucent grey that reads on any surface: off switches, and chips or picked segments on a sheet group.
  translucentFill: 'rgba(120, 120, 128, 0.36)',
  // --chat-composer-surface painted over --chat-canvas, and --chat-composer-border.
  composerSurface: 'rgba(24, 28, 38, 0.80)',
  composerBorder: 'rgba(255, 255, 255, 0.13)',
  composerControl: '#2a2d38',
  // A floating card's hairline edge (the answer card), a step stronger than the composer's.
  floatingCardBorder: 'rgba(250, 250, 250, 0.16)',
  // The approval card: a surface clearly off the chat, an inset for the command, filled answer rows,
  // its quieter text, and a Deny label that keeps 4.5:1 on the row fill.
  answerCardSurface: '#2e2e2e',
  answerCardBorder: '#4d4d4d',
  answerCardInset: '#1f1f1f',
  answerCardRow: '#3c3c3c',
  answerCardTextSecondary: '#cdcdcd',
  answerCardDestructiveText: '#ff8080',
  // An unfilled choice's edge on a card, 3:1 against it (WCAG 1.4.11), and the faint fill of the picked one.
  choiceBorder: 'rgba(255, 255, 255, 0.34)',
  choiceSelectedFill: 'rgba(134, 239, 172, 0.08)',
  // A small filled pill on a card (a queued row's Steer): light needs more than bgRaised to read on white.
  cardPillFill: '#262626',
  // A text field's edge, 3:1 on the screen, a sheet and a sheet group (WCAG 1.4.11): desktop's dark --ring.
  inputBorder: '#737373',
  skillToken: '#8ab4f8',
  skillTokenSurface: 'rgba(59, 130, 246, 0.2)',
  mentionText: '#8ab4f8',
  mentionSurface: 'rgba(96, 165, 250, 0.16)',
  // Workspace user bubble: Alma Magpie graphite pill (borderless).
  chatUserSurface: '#2b2d36',
  chatUserBorder: 'transparent',
  // Bot IM Dialogue bubbles: unified soft obsidian-mist pill matching workspace bubbles.
  botUserBubbleSurface: '#272b36',
  botUserBubbleBorder: 'transparent',
  botUserBubbleText: '#f4f4f7',
  botUserBubbleMention: '#8ab4f8',
  botUserBubbleMentionBg: 'rgba(96, 165, 250, 0.16)',
  botAssistantBubbleSurface: '#1e212b',
  botAssistantBubbleBorder: 'rgba(255, 255, 255, 0.06)',
  botDeliveryCardSurface: '#1c1f28',
  botDeliveryCardBorder: 'rgba(255, 255, 255, 0.08)',
  noticeErrorSurface: 'rgba(239, 68, 68, 0.12)',
  noticeErrorBorder: 'rgba(248, 113, 113, 0.24)',
  chatForegroundStrong: '#ededf1',
  // --chat-canvas: the chat's one ground, under its header, tabs, transcript and composer.
  chatCanvas: '#14161b',
  // A box inside a chat or rendered Markdown: bgPanel would vanish on chatCanvas, so dark lifts it to bgRaised.
  chatPanel: '#1e212b',

  // --foreground, --muted-foreground, --chat-foreground-faint
  textPrimary: '#fafafa',
  textSecondary: '#acacac',
  // 4.5:1 on sheetGroup, bgRaised and chatPanel.
  textMuted: '#8f8f8f',

  // --primary: the filled primary-action surface.
  surfaceBright: '#e5e5e5',
  // A list screen's floating create (+) button: the accent, as on Home, since a pale disc glares on the dark page.
  createActionFill: '#3276f2',
  onCreateActionFill: '#ffffff',

  accentBlue: '#3276f2',
  // White text preserves contrast on saturated accent fills.
  onAccent: '#ffffff',

  // --status-success, --status-warning, --destructive
  statusGreen: '#86efac',
  statusAmber: '#eab308',
  // Amber as words: the fill colour is under 4.5:1 on white.
  statusAmberText: '#eab308',
  // Desktop's --agent-working and its emerald done dot; light steps each down to 3:1 or better on white.
  agentWorking: '#eab308',
  agentWorkingTrack: 'rgba(234, 179, 8, 0.25)',
  agentDone: '#10b981',
  // Desktop's --agent-question: something waits on the owner (an item that needs you).
  agentQuestion: '#f97316',
  // Desktop's --agent-question-text and bg-agent-question/12: the Needs you tag's words and fill.
  agentQuestionText: '#fdba74',
  agentQuestionTint: 'rgba(249, 115, 22, 0.12)',
  // Text on an agentQuestion fill (a count badge): 4.5:1 in both schemes, which white is not.
  onAgentQuestion: '#0a0a0a',
  statusRed: '#ff6568',
  // Desktop's --destructive-foreground: dark ink on the light-red dark fill.
  onStatusRed: '#450a0a',
  // Match desktop’s merge CTA fill and text.
  mergeGreen: '#16a34a',
  onMergeGreen: '#ffffff',
  // Desktop's merged-PR purple (`dark:text-purple-300`).
  statusPurple: '#d8b4fe',
  gitDecorationAdded: '#81b88b',
  gitDecorationDeleted: '#c74e39',
  gitDecorationModified: '#e2c08d',
  // GitHub's (Primer) diff colours, Kelvin's choice for every phone diff: row ground, line-number cell over it,
  // the +/− sign, unchanged line numbers, and the blue "unchanged lines" fold band.
  diffAddedBg: 'rgba(46, 160, 67, 0.15)',
  diffDeletedBg: 'rgba(248, 81, 73, 0.13)',
  diffAddedGutter: 'rgba(63, 185, 80, 0.3)',
  diffDeletedGutter: 'rgba(248, 81, 73, 0.3)',
  diffAddedSign: '#3fb950',
  diffDeletedSign: '#f85149',
  diffLineNumber: '#6e7681',
  diffFoldBg: 'rgba(56, 139, 253, 0.1)',
  diffFoldGutter: 'rgba(56, 139, 253, 0.22)',
  diffFoldText: '#4493f8',
  // Desktop's `--chat-diff-*`: decoration mixed toward foreground for tinted rows.
  chatDiffAdded: '#a5ccac',
  chatDiffRemoved: '#d68273',

  // GitHub's Primer dark syntax palette (prettylights); type is its built-in orange, tag covers keys and tag names.
  syntaxComment: '#8b949e',
  syntaxKeyword: '#ff7b72',
  syntaxString: '#a5d6ff',
  syntaxNumber: '#79c0ff',
  syntaxType: '#ffa657',
  syntaxFunction: '#d2a8ff',
  syntaxVariable: '#ffa657',
  syntaxMeta: '#79c0ff',
  syntaxTag: '#7ee787',

  // Terminal WebView background (Tokyonight) — separate from app chrome
  terminalBg: '#1a1b26'
}

export type MobilePalette = { readonly [K in keyof typeof darkColors]: string }

const lightColors: MobilePalette = {
  bgBase: '#ffffff',
  bgPanel: '#f9f9fb',
  bgRaised: '#f1f1f4',
  borderSubtle: '#e3e3e8',
  separator: '#ececf0',
  editorSurface: '#ffffff',
  // Light inverts it: Magpie pale grey under crisp white groups.
  sheetSurface: '#f4f4f6',
  sheetGroup: '#ffffff',
  // Alma Magpie --bg: grouped pages (lists, settings) sit on pale mist so white cells read without heavy borders.
  groupedPage: '#f4f4f6',
  glassSurface: 'rgba(255, 255, 255, 0.72)',
  glassSurfaceStrong: 'rgba(255, 255, 255, 0.78)',
  glassBorder: 'rgba(28, 28, 33, 0.075)',
  glassPill: 'rgba(28, 28, 33, 0.055)',
  glassPillActive: 'rgba(255, 255, 255, 0.96)',
  unpickedTitle: '#b4b4bc',
  translucentFill: 'rgba(120, 120, 128, 0.14)',
  composerSurface: 'rgba(255, 255, 255, 0.78)',
  composerBorder: 'rgba(28, 28, 33, 0.08)',
  composerControl: '#f1f1f4',
  floatingCardBorder: 'rgba(10, 10, 10, 0.14)',
  answerCardSurface: '#ffffff',
  answerCardBorder: 'rgba(10, 10, 10, 0.22)',
  answerCardInset: '#f5f5f5',
  answerCardRow: '#ececec',
  answerCardTextSecondary: '#404040',
  answerCardDestructiveText: '#c10012',
  choiceBorder: 'rgba(0, 0, 0, 0.44)',
  choiceSelectedFill: 'rgba(20, 118, 56, 0.06)',
  cardPillFill: 'rgba(120, 120, 128, 0.16)',
  // Desktop's light --ring (#a1a1a1) is under 3:1 on white, so both schemes share the dark one.
  inputBorder: '#737373',
  skillToken: '#1d4ed8',
  skillTokenSurface: 'rgba(59, 130, 246, 0.12)',
  mentionText: '#1d4ed8',
  mentionSurface: 'rgba(37, 99, 235, 0.09)',
  chatUserSurface: '#f1f1f4',
  chatUserBorder: 'transparent',
  botUserBubbleSurface: '#f1f1f4',
  botUserBubbleBorder: 'transparent',
  botUserBubbleText: '#1c1c21',
  botUserBubbleMention: '#1d4ed8',
  botUserBubbleMentionBg: 'rgba(37, 99, 235, 0.09)',
  botAssistantBubbleSurface: '#f4f4f6',
  botAssistantBubbleBorder: 'transparent',
  botDeliveryCardSurface: '#f9f9fb',
  botDeliveryCardBorder: '#ececf0',
  noticeErrorSurface: 'rgba(239, 68, 68, 0.06)',
  noticeErrorBorder: 'rgba(239, 68, 68, 0.18)',
  chatForegroundStrong: '#1c1c21',
  chatCanvas: '#ffffff',
  chatPanel: '#f9f9fb',

  textPrimary: '#1c1c21',
  textSecondary: '#52525b',
  textMuted: '#85858d',

  surfaceBright: '#171717',
  createActionFill: '#171717',
  onCreateActionFill: '#ffffff',

  accentBlue: '#225be3',
  onAccent: '#ffffff',

  statusGreen: '#147638',
  statusAmber: '#ca8a04',
  statusAmberText: '#a16207',
  agentWorking: '#a16207',
  agentWorkingTrack: 'rgba(161, 98, 7, 0.25)',
  agentDone: '#147638',
  agentQuestion: '#ea580c',
  agentQuestionText: '#c2410c',
  agentQuestionTint: 'rgba(234, 88, 12, 0.12)',
  onAgentQuestion: '#0a0a0a',
  statusRed: '#e40014',
  onStatusRed: '#ffffff',
  mergeGreen: '#16a34a',
  onMergeGreen: '#ffffff',
  statusPurple: '#9333ea',
  gitDecorationAdded: '#587c0c',
  gitDecorationDeleted: '#ad0707',
  gitDecorationModified: '#895503',
  diffAddedBg: '#dafbe1',
  diffDeletedBg: '#ffebe9',
  diffAddedGutter: '#aceebb',
  diffDeletedGutter: '#ffcecb',
  diffAddedSign: '#1a7f37',
  diffDeletedSign: '#cf222e',
  diffLineNumber: '#6e7781',
  diffFoldBg: '#ddf4ff',
  diffFoldGutter: 'rgba(84, 174, 255, 0.4)',
  diffFoldText: '#0969da',
  chatDiffAdded: '#415a0b',
  chatDiffRemoved: '#7c0808',

  // GitHub's Primer light syntax palette (prettylights).
  syntaxComment: '#59636e',
  syntaxKeyword: '#cf222e',
  syntaxString: '#0a3069',
  syntaxNumber: '#0550ae',
  syntaxType: '#953800',
  syntaxFunction: '#8250df',
  syntaxVariable: '#953800',
  syntaxMeta: '#0550ae',
  syntaxTag: '#116329',

  terminalBg: '#1a1b26'
}

const palettesByStyle = buildMobileThemePalettes(darkColors, lightColors)

let currentScheme: MobileColorScheme = 'dark'
let currentThemeStyle: MobileThemeStyle = 'liquid'
const schemeListeners = new Set<() => void>()
const styleListeners = new Set<() => void>()

export function paletteForScheme(
  scheme: MobileColorScheme,
  style: MobileThemeStyle = currentThemeStyle
): MobilePalette {
  return palettesByStyle[style][scheme]
}

export function getMobileColorScheme(): MobileColorScheme {
  return currentScheme
}

export function getMobileThemeStyle(): MobileThemeStyle {
  return currentThemeStyle
}

// For event handlers and effects; render code reads useMobileColors() so React Compiler sees the dependency.
export function getMobilePalette(): MobilePalette {
  return palettesByStyle[currentThemeStyle][currentScheme]
}

export function applyMobileColorScheme(scheme: MobileColorScheme): void {
  if (scheme === currentScheme) {
    return
  }
  currentScheme = scheme
  for (const listener of schemeListeners) {
    listener()
  }
}

export function applyMobileThemeStyle(style: MobileThemeStyle): void {
  if (style === currentThemeStyle) {
    return
  }
  currentThemeStyle = style
  for (const listener of styleListeners) {
    listener()
  }
  for (const listener of schemeListeners) {
    listener()
  }
}

export function subscribeMobileColorScheme(listener: () => void): () => void {
  schemeListeners.add(listener)
  return () => {
    schemeListeners.delete(listener)
  }
}

export function subscribeMobileThemeStyle(listener: () => void): () => void {
  styleListeners.add(listener)
  return () => {
    styleListeners.delete(listener)
  }
}
