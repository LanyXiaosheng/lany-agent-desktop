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
}

const THEME_PRESET_KEY = 'lany.ui.themePreset'
const SIDEBAR_SEGMENT_KEY = 'lany.ui.sidebarSegment'
const BOT_DENSITY_KEY = 'lany.ui.botDensity'
const CLEAN_MODE_KEY = 'lany.ui.cleanMode'
const CLEAN_MODE_MIGRATED_KEY = 'lany.ui.cleanModeMigrated.v1'

const listeners = new Set<() => void>()

function isTestEnvironment(): boolean {
  return typeof process !== 'undefined' && process.env !== undefined && Boolean(process.env.VITEST)
}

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
  return value === 'compact' ? 'compact' : 'standard'
}

function parseCleanMode(value: string | null): boolean {
  if (value === 'false') {
    return false
  }
  if (value === 'true') {
    return true
  }
  return !isTestEnvironment()
}

let cachedSnapshot: LanyPreferencesSnapshot = {
  themePreset: parseThemePreset(readStorage(THEME_PRESET_KEY)),
  sidebarSegment: parseSidebarSegment(readStorage(SIDEBAR_SEGMENT_KEY)),
  botDensity: parseBotDensity(readStorage(BOT_DENSITY_KEY)),
  cleanMode: parseCleanMode(readStorage(CLEAN_MODE_KEY))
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

export function setLanyCleanMode(cleanMode: boolean): void {
  if (cachedSnapshot.cleanMode === cleanMode) {
    return
  }
  cachedSnapshot = { ...cachedSnapshot, cleanMode }
  writeStorage(CLEAN_MODE_KEY, cleanMode ? 'true' : 'false')
  applyLanyPreferencesToDocument(cachedSnapshot)
  emitChange()
}

export function toggleLanyBotDensity(): void {
  setLanyBotDensity(cachedSnapshot.botDensity === 'compact' ? 'standard' : 'compact')
}

export function hasAppliedLanyCleanModeMigration(): boolean {
  return readStorage(CLEAN_MODE_MIGRATED_KEY) === '1'
}

export function markLanyCleanModeMigrationApplied(): void {
  writeStorage(CLEAN_MODE_MIGRATED_KEY, '1')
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
