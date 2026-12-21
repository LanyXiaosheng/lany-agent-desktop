import { useSyncExternalStore } from 'react'

export type LanyThemePreset = 'mono' | 'indigo' | 'acid'
export type LanySidebarSegment = 'all' | 'bots' | 'projects'
export type LanyBotDensity = 'standard' | 'compact'

export type LanyPreferencesSnapshot = {
  themePreset: LanyThemePreset
  sidebarSegment: LanySidebarSegment
  botDensity: LanyBotDensity
  /** Codex / Antigravity style clean single-sidebar mode: hides VS Code rail & bottom status bar. */
  cleanMode: boolean
  /** Obsidian Prism optics: lit rim, directional sheen and focus halo (lany-optics.css). */
  prismOptics: boolean
}

const THEME_PRESET_KEY = 'lany.ui.themePreset'
const SIDEBAR_SEGMENT_KEY = 'lany.ui.sidebarSegment'
const BOT_DENSITY_KEY = 'lany.ui.botDensity'
const PRISM_OPTICS_KEY = 'lany.ui.prismOptics'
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

function writeStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value)
    }
  } catch {
    // Ignore storage quota or sandbox errors in tests.
  }
}

function parseThemePreset(value: string | null): LanyThemePreset {
  if (value === 'indigo' || value === 'acid' || value === 'mono') {
    return value
  }
  return 'mono'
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
  return value === '1'
}

let cachedSnapshot: LanyPreferencesSnapshot = {
  themePreset: parseThemePreset(readStorage(THEME_PRESET_KEY)),
  sidebarSegment: parseSidebarSegment(readStorage(SIDEBAR_SEGMENT_KEY)),
  botDensity: parseBotDensity(readStorage(BOT_DENSITY_KEY)),
  cleanMode: true,
  prismOptics: parsePrismOptics(readStorage(PRISM_OPTICS_KEY))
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
  root.dataset.lanyBotDensity = snapshot.botDensity
  root.dataset.lanyCleanMode = snapshot.cleanMode ? 'true' : 'false'
  if (snapshot.prismOptics) {
    root.dataset.lanyOptics = 'prism'
  } else {
    delete root.dataset.lanyOptics
  }
}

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
  if (cachedSnapshot.prismOptics === prismOptics) {
    return
  }
  cachedSnapshot = { ...cachedSnapshot, prismOptics }
  writeStorage(PRISM_OPTICS_KEY, prismOptics ? '1' : '0')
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
