import { useSyncExternalStore } from 'react'
import type { LanyPrismSurface, LanyThemePreset } from './lany-prism-presets'
import {
  applyLanyPrismSuiteToDocument,
  findLanyPrismSuiteTheme,
  parseLanyPrismSuiteTheme,
  resolveLanyPrismSuiteSubtheme,
  type LanyPrismSuiteThemeId
} from './lany-prism-suite-themes'
import { subscribeLanyPrismEffects } from './lany-prism-effects'
import { syncLanyPrismEngine } from './lany-prism-engine-bridge'

export {
  LANY_PRISM_ACCENTS,
  LANY_PRISM_SURFACES,
  type LanyPrismSurface,
  type LanyThemePreset
} from './lany-prism-presets'
export type LanySidebarSegment = 'all' | 'bots' | 'projects'
export type LanyBotDensity = 'standard' | 'compact'

export type LanyPreferencesSnapshot = {
  themePreset: LanyThemePreset
  prismSurface: LanyPrismSurface
  sidebarSegment: LanySidebarSegment
  botDensity: LanyBotDensity
  /** Codex / Antigravity style clean single-sidebar mode: hides VS Code rail & bottom status bar. */
  cleanMode: boolean
  /** Obsidian Prism optics: faceted glass, lit rim, horizon glow and focus halo (lany-optics.css). */
  prismOptics: boolean
  /** Optional Orca Prism Suite smoked-obsidian theme (null keeps the existing base surface). */
  prismSuiteTheme: LanyPrismSuiteThemeId | null
  /** Optional subtheme ID for flagship Orca Prism Suite packs. */
  prismSuiteSubtheme: string | null
}

const THEME_PRESET_KEY = 'lany.ui.themePreset'
const PRISM_SURFACE_KEY = 'lany.ui.prismSurface'
const SIDEBAR_SEGMENT_KEY = 'lany.ui.sidebarSegment'
const BOT_DENSITY_KEY = 'lany.ui.botDensity'
const PRISM_OPTICS_KEY = 'lany.ui.prismOptics'
const PRISM_SUITE_THEME_KEY = 'lany.ui.prismSuiteTheme'
const PRISM_SUITE_SUBTHEME_KEY = 'lany.ui.prismSuiteSubtheme'
const CLEAN_MODE_MIGRATED_KEY = 'lany.ui.cleanModeMigrated.v1'
const V6_LAYOUT_MIGRATED_KEY = 'lany.ui.v6LayoutMigrated.v1'

const listeners = new Set<() => void>()

function readStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (typeof window !== 'undefined') {
      if (value === null) {
        window.localStorage.removeItem(key)
      } else {
        window.localStorage.setItem(key, value)
      }
    }
  } catch {
    // Ignore storage quota or sandbox errors in tests.
  }
}

export function parseLanyThemePreset(value: string | null): LanyThemePreset {
  if (
    value === 'cobalt' ||
    value === 'iris' ||
    value === 'borealis' ||
    value === 'amber' ||
    value === 'mono' ||
    value === 'acid'
  ) {
    return value
  }
  if (value === 'indigo') {
    return 'iris'
  }
  return 'cobalt'
}

export function parseLanyPrismSurface(value: string | null): LanyPrismSurface {
  if (
    value === 'minimal' ||
    value === 'crystal' ||
    value === 'alabaster' ||
    value === 'obsidian' ||
    value === 'charcoal'
  ) {
    return value
  }
  return 'crystal'
}

function parseSidebarSegment(value: string | null): LanySidebarSegment {
  if (value === 'bots' || value === 'projects' || value === 'all') {
    return value
  }
  return 'all'
}

function parseBotDensity(value: string | null): LanyBotDensity {
  return value === 'standard' ? 'standard' : 'compact'
}

function parsePrismOptics(value: string | null): boolean {
  // Default on in Obsidian Prism integration; respect explicit opt-out ('0').
  return value !== '0'
}

let cachedSnapshot: LanyPreferencesSnapshot = {
  themePreset: parseLanyThemePreset(readStorage(THEME_PRESET_KEY)),
  prismSurface: parseLanyPrismSurface(readStorage(PRISM_SURFACE_KEY)),
  sidebarSegment: parseSidebarSegment(readStorage(SIDEBAR_SEGMENT_KEY)),
  botDensity: parseBotDensity(readStorage(BOT_DENSITY_KEY)),
  cleanMode: true,
  prismOptics: parsePrismOptics(readStorage(PRISM_OPTICS_KEY)),
  prismSuiteTheme: parseLanyPrismSuiteTheme(readStorage(PRISM_SUITE_THEME_KEY)),
  prismSuiteSubtheme: readStorage(PRISM_SUITE_SUBTHEME_KEY)
}

function emitChange(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function applyLanyPreferencesToDocument(
  snapshot: LanyPreferencesSnapshot = cachedSnapshot
): void {
  if (typeof document === 'undefined') {
    return
  }
  const root = document.documentElement
  root.dataset.lanyPreset = snapshot.themePreset
  root.dataset.lanyPrismSurface = snapshot.prismSurface
  root.dataset.lanyBotDensity = snapshot.botDensity
  root.dataset.lanyCleanMode = snapshot.cleanMode ? 'true' : 'false'
  const suiteActive = snapshot.prismSuiteTheme !== null
  if (suiteActive || (snapshot.prismOptics && snapshot.prismSurface !== 'minimal')) {
    root.dataset.lanyOptics = 'prism'
  } else {
    delete root.dataset.lanyOptics
  }
  applyLanyPrismSuiteToDocument(snapshot.prismSuiteTheme, snapshot.prismSuiteSubtheme)
  syncLanyPrismEngine(snapshot.prismSuiteTheme, snapshot.prismSuiteSubtheme)
}

subscribeLanyPrismEffects(() => {
  syncLanyPrismEngine(cachedSnapshot.prismSuiteTheme, cachedSnapshot.prismSuiteSubtheme)
})

export function getLanyPreferencesSnapshot(): LanyPreferencesSnapshot {
  return cachedSnapshot
}

export function setLanyThemePreset(themePreset: LanyThemePreset): void {
  if (cachedSnapshot.themePreset === themePreset) {
    return
  }
  cachedSnapshot = { ...cachedSnapshot, themePreset }
  writeStorage(THEME_PRESET_KEY, themePreset)
  applyLanyPreferencesToDocument(cachedSnapshot)
  emitChange()
}

export function setLanyPrismSurface(prismSurface: LanyPrismSurface): void {
  const nextOptics = prismSurface !== 'minimal'
  if (
    cachedSnapshot.prismSurface === prismSurface &&
    cachedSnapshot.prismOptics === nextOptics &&
    cachedSnapshot.prismSuiteTheme === null
  ) {
    return
  }
  cachedSnapshot = {
    ...cachedSnapshot,
    prismSurface,
    prismOptics: nextOptics,
    prismSuiteTheme: null,
    prismSuiteSubtheme: null
  }
  writeStorage(PRISM_SURFACE_KEY, prismSurface)
  writeStorage(PRISM_OPTICS_KEY, nextOptics ? '1' : '0')
  writeStorage(PRISM_SUITE_THEME_KEY, null)
  writeStorage(PRISM_SUITE_SUBTHEME_KEY, null)
  applyLanyPreferencesToDocument(cachedSnapshot)
  emitChange()
}

export function setLanyPrismSuiteTheme(
  prismSuiteTheme: LanyPrismSuiteThemeId | null,
  prismSuiteSubtheme?: string | null
): void {
  const themeDef = findLanyPrismSuiteTheme(prismSuiteTheme)
  const resolvedSub = themeDef
    ? (resolveLanyPrismSuiteSubtheme(themeDef, prismSuiteSubtheme ?? null)?.id ?? null)
    : null
  const nextOptics = prismSuiteTheme ? true : cachedSnapshot.prismOptics
  if (
    cachedSnapshot.prismSuiteTheme === prismSuiteTheme &&
    cachedSnapshot.prismSuiteSubtheme === resolvedSub &&
    cachedSnapshot.prismOptics === nextOptics
  ) {
    return
  }
  cachedSnapshot = {
    ...cachedSnapshot,
    prismSuiteTheme,
    prismSuiteSubtheme: resolvedSub,
    prismOptics: nextOptics
  }
  writeStorage(PRISM_SUITE_THEME_KEY, prismSuiteTheme)
  writeStorage(PRISM_SUITE_SUBTHEME_KEY, resolvedSub)
  if (prismSuiteTheme) {
    writeStorage(PRISM_OPTICS_KEY, '1')
  }
  applyLanyPreferencesToDocument(cachedSnapshot)
  emitChange()
}

export function setLanyPrismSuiteSubtheme(subthemeId: string): void {
  if (!cachedSnapshot.prismSuiteTheme) {
    return
  }
  setLanyPrismSuiteTheme(cachedSnapshot.prismSuiteTheme, subthemeId)
}

export function setLanySidebarSegment(sidebarSegment: LanySidebarSegment): void {
  if (cachedSnapshot.sidebarSegment === sidebarSegment) {
    return
  }
  cachedSnapshot = { ...cachedSnapshot, sidebarSegment }
  writeStorage(SIDEBAR_SEGMENT_KEY, sidebarSegment)
  emitChange()
}

export function setLanyBotDensity(botDensity: LanyBotDensity): void {
  if (cachedSnapshot.botDensity === botDensity) {
    return
  }
  cachedSnapshot = { ...cachedSnapshot, botDensity }
  writeStorage(BOT_DENSITY_KEY, botDensity)
  applyLanyPreferencesToDocument(cachedSnapshot)
  emitChange()
}

export function toggleLanyBotDensity(): void {
  setLanyBotDensity(cachedSnapshot.botDensity === 'compact' ? 'standard' : 'compact')
}

export function setLanyPrismOptics(prismOptics: boolean): void {
  const nextSurface: LanyPrismSurface =
    prismOptics && cachedSnapshot.prismSurface === 'minimal'
      ? 'crystal'
      : cachedSnapshot.prismSurface
  const nextSuite = prismOptics ? cachedSnapshot.prismSuiteTheme : null
  const nextSub = prismOptics ? cachedSnapshot.prismSuiteSubtheme : null
  if (
    cachedSnapshot.prismOptics === prismOptics &&
    cachedSnapshot.prismSurface === nextSurface &&
    cachedSnapshot.prismSuiteTheme === nextSuite
  ) {
    return
  }
  cachedSnapshot = {
    ...cachedSnapshot,
    prismOptics,
    prismSurface: nextSurface,
    prismSuiteTheme: nextSuite,
    prismSuiteSubtheme: nextSub
  }
  writeStorage(PRISM_OPTICS_KEY, prismOptics ? '1' : '0')
  writeStorage(PRISM_SURFACE_KEY, nextSurface)
  if (!prismOptics) {
    writeStorage(PRISM_SUITE_THEME_KEY, null)
    writeStorage(PRISM_SUITE_SUBTHEME_KEY, null)
  }
  applyLanyPreferencesToDocument(cachedSnapshot)
  emitChange()
}

export function hasAppliedLanyCleanModeMigration(): boolean {
  return readStorage(CLEAN_MODE_MIGRATED_KEY) === '1'
}

export function markLanyCleanModeMigrationApplied(): void {
  writeStorage(CLEAN_MODE_MIGRATED_KEY, '1')
}

export function hasAppliedLanyV6LayoutMigration(): boolean {
  return readStorage(V6_LAYOUT_MIGRATED_KEY) === '1'
}

export function markLanyV6LayoutMigrationApplied(): void {
  writeStorage(V6_LAYOUT_MIGRATED_KEY, '1')
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useLanyPreferences(): LanyPreferencesSnapshot {
  return useSyncExternalStore(subscribe, getLanyPreferencesSnapshot, getLanyPreferencesSnapshot)
}
