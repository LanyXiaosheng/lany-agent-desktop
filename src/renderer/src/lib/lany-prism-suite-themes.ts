/*
 * Orca Prism Suite — Theme Registry, Token Resolver & Lossless Document Applicator
 * Adapted from Fishkiller111/orca-prism-suite (GPL-3.0-only).
 */
import suiteThemesRaw from './lany-prism-suite-data.json'

export type LanyPrismSuiteThemeId =
  | 'ag-porcelain'
  | 'sakura-daylight'
  | 'celadon-jade'
  | 'morning-parchment'
  | 'champagne-atelier'
  | 'iris-cloud'
  | 'obsidian'
  | 'vampire'
  | 'ember'
  | 'sakura-noir'
  | 'cyber-jade'
  | 'aurum-sovereign'
  | 'cyberpunk-2077'
  | 'bloodborne'
  | 'warhammer-chaos'

export type LanyPrismSuiteColors = Record<
  | 'bg0'
  | 'bg1'
  | 'bg2'
  | 'bg3'
  | 'bg4'
  | 'glass'
  | 'glassHover'
  | 'sidebar'
  | 'panel'
  | 'popover'
  | 'popoverDeep'
  | 'well'
  | 'hairline'
  | 'hairlineStrong'
  | 'text'
  | 'textStrong'
  | 'textMuted'
  | 'accent'
  | 'accent2'
  | 'accentGlow'
  | 'accentBorder'
  | 'accentSoft'
  | 'backdropRadial'
  | 'tok0'
  | 'tok1'
  | 'tok2',
  string
>

export type LanyPrismSuiteSubtheme = {
  id: string
  name: string
  nameEn: string
  badge?: string
  description?: string
  swatches: readonly string[]
  accentOverrides?: Partial<Record<string, string>>
  backdropPalette?: {
    spectrumStops?: readonly string[]
    horizonStops?: readonly string[]
    backdropRadial?: string
  }
  textPalette?: Partial<Record<string, string>>
  gradientPalette?: Partial<Record<string, string>>
  chat?: Partial<Record<string, string>>
}

export type LanyPrismSuiteTheme = {
  id: LanyPrismSuiteThemeId
  mode: 'light' | 'dark'
  name: string
  nameEn: string
  description: string
  tier: 'standard' | 'flagship'
  previewSwatches: readonly string[]
  defaultSubtheme?: string
  colors: LanyPrismSuiteColors
  spectrum: { stops: readonly string[]; horizon: readonly string[] }
  chat: Partial<Record<string, string>>
  subthemes?: readonly LanyPrismSuiteSubtheme[]
}

export const LANY_PRISM_SUITE_THEMES: readonly LanyPrismSuiteTheme[] =
  suiteThemesRaw as unknown as readonly LanyPrismSuiteTheme[]

export const LANY_PRISM_SUITE_LIGHT_THEMES: readonly LanyPrismSuiteTheme[] =
  LANY_PRISM_SUITE_THEMES.filter((theme) => theme.mode === 'light')

export const LANY_PRISM_SUITE_DARK_THEMES: readonly LanyPrismSuiteTheme[] =
  LANY_PRISM_SUITE_THEMES.filter((theme) => theme.mode === 'dark')

const THEME_BY_ID = new Map<LanyPrismSuiteThemeId, LanyPrismSuiteTheme>(
  LANY_PRISM_SUITE_THEMES.map((theme) => [theme.id, theme])
)

const COLOR_VAR_MAP: Record<keyof LanyPrismSuiteColors, string> = {
  bg0: '--op-bg-0',
  bg1: '--op-bg-1',
  bg2: '--op-bg-2',
  bg3: '--op-bg-3',
  bg4: '--op-bg-4',
  glass: '--op-glass',
  glassHover: '--op-glass-hover',
  sidebar: '--op-sidebar',
  panel: '--op-panel',
  popover: '--op-popover',
  popoverDeep: '--op-popover-deep',
  well: '--op-well',
  hairline: '--op-hairline',
  hairlineStrong: '--op-hairline-strong',
  text: '--op-text',
  textStrong: '--op-text-strong',
  textMuted: '--op-text-muted',
  accent: '--op-accent',
  accent2: '--op-accent-2',
  accentGlow: '--op-accent-glow',
  accentBorder: '--op-accent-border',
  accentSoft: '--op-accent-soft',
  backdropRadial: '--op-backdrop-radial',
  tok0: '--op-tok-0',
  tok1: '--op-tok-1',
  tok2: '--op-tok-2'
}

const CHAT_VAR_MAP: Record<string, string> = {
  foreground: '--lany-prism-chat-fg',
  foregroundStrong: '--lany-prism-chat-fg-strong',
  foregroundFaint: '--lany-prism-chat-fg-faint',
  boldForeground: '--lany-prism-chat-bold-color',
  italicForeground: '--lany-prism-chat-italic',
  link: '--lany-prism-chat-link-color',
  linkHover: '--lany-prism-chat-link-hover',
  heading: '--lany-prism-chat-heading-color',
  headingAccent: '--lany-prism-chat-heading-accent',
  userBg: '--lany-prism-chat-user-bg',
  userBorder: '--lany-prism-chat-user-border',
  userBorderHover: '--lany-prism-chat-user-border-hover',
  userTopRim: '--lany-prism-chat-user-rim',
  userGlow: '--lany-prism-chat-user-glow',
  userSpine: '--lany-prism-chat-user-spine',
  cardBg: '--lany-prism-chat-card-bg',
  cardBgHover: '--lany-prism-chat-card-bg-hover',
  cardBorder: '--lany-prism-chat-card-border',
  cardBorderHover: '--lany-prism-chat-card-border-hover',
  cardTopRim: '--lany-prism-chat-card-rim',
  codeBg: '--lany-prism-chat-code-bg',
  codeBorder: '--lany-prism-chat-code-border',
  codeHeaderBg: '--lany-prism-chat-code-header-bg',
  codeForeground: '--lany-prism-chat-code-fg',
  inlineCodeBg: '--lany-prism-chat-inline-code-bg',
  inlineCodeBorder: '--lany-prism-chat-inline-code-border',
  inlineCodeForeground: '--lany-prism-chat-inline-code-fg',
  blockquoteBg: '--lany-prism-chat-blockquote-bg',
  blockquoteBorder: '--lany-prism-chat-blockquote-border',
  marker: '--lany-prism-chat-marker',
  rail: '--lany-prism-chat-rail',
  railActive: '--lany-prism-chat-rail-active',
  tableHeaderBg: '--lany-prism-chat-table-header-bg',
  tableBorder: '--lany-prism-chat-table-border',
  selectionBg: '--lany-prism-chat-selection-bg',
  selectionFg: '--lany-prism-chat-selection-fg',
  sheet: '--lany-prism-chat-sheet',
  focusRing: '--lany-prism-chat-focus-ring',
  textShadow: '--lany-prism-chat-text-shadow'
}

const SUB_TEXT_VAR_MAP: Record<string, string> = {
  accent: '--lany-prism-sub-text-accent',
  accentBright: '--lany-prism-sub-text-accent-bright',
  selectionBg: '--lany-prism-sub-selection-bg',
  selectionText: '--lany-prism-sub-selection-text'
}

const SUB_QUADRANT_VAR_MAP: Record<string, string> = {
  quadrantTL: '--lany-prism-sub-quadrant-tl',
  quadrantBL: '--lany-prism-sub-quadrant-bl',
  quadrantTR: '--lany-prism-sub-quadrant-tr',
  quadrantBR: '--lany-prism-sub-quadrant-br'
}

const HORIZON_VARS = ['--op-horizon-0', '--op-horizon-1', '--op-horizon-2', '--op-horizon-3']

export const LANY_PRISM_SUITE_MANAGED_VARS: readonly string[] = [
  ...Object.values(COLOR_VAR_MAP),
  ...Object.values(CHAT_VAR_MAP),
  '--op-spectrum-rim',
  '--op-starfield-grad',
  ...HORIZON_VARS,
  ...Object.values(SUB_TEXT_VAR_MAP),
  ...Object.values(SUB_QUADRANT_VAR_MAP)
]

export function parseLanyPrismSuiteTheme(value: string | null): LanyPrismSuiteThemeId | null {
  return value && THEME_BY_ID.has(value as LanyPrismSuiteThemeId)
    ? (value as LanyPrismSuiteThemeId)
    : null
}

export function findLanyPrismSuiteTheme(
  id: LanyPrismSuiteThemeId | null
): LanyPrismSuiteTheme | null {
  return id ? (THEME_BY_ID.get(id) ?? null) : null
}

export function resolveLanyPrismSuiteSubtheme(
  theme: LanyPrismSuiteTheme,
  subthemeId: string | null
): LanyPrismSuiteSubtheme | null {
  const subs = theme.subthemes
  if (!subs || subs.length === 0) {
    return null
  }
  return (
    (subthemeId ? subs.find((sub) => sub.id === subthemeId) : undefined) ??
    (theme.defaultSubtheme ? subs.find((sub) => sub.id === theme.defaultSubtheme) : undefined) ??
    subs[0] ??
    null
  )
}

function buildSpectrumGradient(stops: readonly string[], fadeEdges: boolean): string {
  const [s0 = '#4285F4', s1 = '#9B72CB', s2 = '#EA4335', s3 = '#FBBC04'] = stops
  return fadeEdges
    ? `linear-gradient(90deg, transparent 0%, ${s0} 16%, ${s1} 44%, ${s2} 72%, ${s3} 90%, transparent 100%)`
    : `linear-gradient(90deg, ${s0} 0%, ${s1} 28%, ${s2} 54%, ${s3} 78%, ${s0} 100%)`
}

function assignMappedVars(
  target: Record<string, string>,
  source: Partial<Record<string, string>> | undefined,
  map: Record<string, string>
): void {
  if (!source) {
    return
  }
  for (const [key, cssVar] of Object.entries(map)) {
    const val = source[key]
    if (val) {
      target[cssVar] = val
    }
  }
}

export function resolveLanyPrismSuiteCssVars(
  themeId: LanyPrismSuiteThemeId,
  subthemeId: string | null
): { subthemeId: string | null; vars: Record<string, string> } {
  const theme = THEME_BY_ID.get(themeId)
  if (!theme) {
    return { subthemeId: null, vars: {} }
  }
  const sub = resolveLanyPrismSuiteSubtheme(theme, subthemeId)
  const overrides = sub?.accentOverrides
  const mergedColors: LanyPrismSuiteColors = {
    ...theme.colors,
    ...(overrides?.accent ? { accent: overrides.accent } : {}),
    ...(overrides?.accent2 ? { accent2: overrides.accent2 } : {}),
    ...(overrides?.accentGlow ? { accentGlow: overrides.accentGlow } : {}),
    ...(overrides?.accentBorder ? { accentBorder: overrides.accentBorder } : {}),
    ...(overrides?.accentSoft ? { accentSoft: overrides.accentSoft } : {}),
    ...(sub?.backdropPalette?.backdropRadial
      ? { backdropRadial: sub.backdropPalette.backdropRadial }
      : {})
  }
  const vars: Record<string, string> = {}
  assignMappedVars(vars, mergedColors, COLOR_VAR_MAP)
  const stops = sub?.backdropPalette?.spectrumStops ?? theme.spectrum.stops
  const horizon = sub?.backdropPalette?.horizonStops ?? theme.spectrum.horizon
  vars['--op-spectrum-rim'] = buildSpectrumGradient(stops, true)
  vars['--op-starfield-grad'] = buildSpectrumGradient(stops, false)
  horizon.forEach((color, idx) => {
    const cssVar = HORIZON_VARS[idx]
    if (cssVar && color) {
      vars[cssVar] = color
    }
  })
  assignMappedVars(vars, { ...theme.chat, ...sub?.chat }, CHAT_VAR_MAP)
  assignMappedVars(vars, sub?.textPalette, SUB_TEXT_VAR_MAP)
  assignMappedVars(vars, sub?.gradientPalette, SUB_QUADRANT_VAR_MAP)
  return { subthemeId: sub?.id ?? null, vars }
}

export function applyLanyPrismSuiteToDocument(
  themeId: LanyPrismSuiteThemeId | null,
  subthemeId: string | null
): void {
  if (typeof document === 'undefined') {
    return
  }
  const root = document.documentElement
  if (!themeId) {
    delete root.dataset.lanyPrismSuite
    delete root.dataset.lanyPrismSuiteMode
    delete root.dataset.lanyPrismSubtheme
    for (const cssVar of LANY_PRISM_SUITE_MANAGED_VARS) {
      root.style.removeProperty(cssVar)
    }
    return
  }
  const theme = THEME_BY_ID.get(themeId)
  const resolved = resolveLanyPrismSuiteCssVars(themeId, subthemeId)
  root.dataset.lanyPrismSuite = themeId
  if (theme) {
    root.dataset.lanyPrismSuiteMode = theme.mode
  }
  if (resolved.subthemeId) {
    root.dataset.lanyPrismSubtheme = resolved.subthemeId
  } else {
    delete root.dataset.lanyPrismSubtheme
  }
  for (const cssVar of LANY_PRISM_SUITE_MANAGED_VARS) {
    const val = resolved.vars[cssVar]
    if (val) {
      root.style.setProperty(cssVar, val)
    } else {
      root.style.removeProperty(cssVar)
    }
  }
}
