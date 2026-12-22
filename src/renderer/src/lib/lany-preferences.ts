import { useSyncExternalStore } from 'react'

export type LanyThemePreset = 'cobalt' | 'iris' | 'borealis' | 'amber' | 'mono' | 'acid'
export type LanyPrismSurface = 'minimal' | 'crystal' | 'alabaster' | 'obsidian' | 'charcoal'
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
}

export const LANY_PRISM_ACCENTS: readonly {
  id: Exclude<LanyThemePreset, 'acid'>
  title: string
  swatch: string
}[] = [
  { id: 'cobalt', title: '钴蓝', swatch: '#2563eb' },
  { id: 'iris', title: '鸢尾', swatch: '#6366f1' },
  { id: 'borealis', title: '极光', swatch: '#0ea5e9' },
  { id: 'amber', title: '琥珀', swatch: '#d97706' },
  { id: 'mono', title: '单色', swatch: '#3f3f46' }
]

export const LANY_PRISM_SURFACES: readonly {
  id: Exclude<LanyPrismSurface, 'minimal'>
  mode: 'light' | 'dark'
  title: string
  subtitle: string
  sidebarBg: string
  canvasBg: string
  glowColor: string
}[] = [
  {
    id: 'crystal',
    mode: 'light',
    title: 'Daylight Crystal',
    subtitle: '日光水晶 · 冷白棱镜',
    sidebarBg: '#f3f6fb',
    canvasBg: '#ffffff',
    glowColor: 'rgba(96, 165, 250, 0.42)'
  },
  {
    id: 'alabaster',
    mode: 'light',
    title: 'Warm Alabaster',
    subtitle: '温润雪花石 · 暖纸面',
    sidebarBg: '#f4f1ea',
    canvasBg: '#fcfbf9',
    glowColor: 'rgba(251, 191, 36, 0.36)'
  },
  {
    id: 'obsidian',
    mode: 'dark',
    title: 'Obsidian Dark',
    subtitle: '熏黑曜石 · 深邃极光',
    sidebarBg: '#0f131b',
    canvasBg: '#0b0e14',
    glowColor: 'rgba(59, 130, 246, 0.48)'
  },
  {
    id: 'charcoal',
    mode: 'dark',
    title: 'Warm Charcoal',
    subtitle: '暖炭石墨 · 护眼低蓝光',
    sidebarBg: '#161619',
    canvasBg: '#111113',
    glowColor: 'rgba(245, 158, 11, 0.34)'
  }
]

const THEME_PRESET_KEY = 'lany.ui.themePreset'
const PRISM_SURFACE_KEY = 'lany.ui.prismSurface'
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
  root.dataset.lanyPrismSurface = snapshot.prismSurface
  root.dataset.lanyBotDensity = snapshot.botDensity
  root.dataset.lanyCleanMode = snapshot.cleanMode ? 'true' : 'false'
  if (snapshot.prismOptics && snapshot.prismSurface !== 'minimal') {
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

export function setLanyPrismSurface(prismSurface: LanyPrismSurface): void {
  const nextOptics = prismSurface !== 'minimal'
  if (cachedSnapshot.prismSurface === prismSurface && cachedSnapshot.prismOptics === nextOptics) {
    return
  }
  cachedSnapshot = { ...cachedSnapshot, prismSurface, prismOptics: nextOptics }
  writeStorage(PRISM_SURFACE_KEY, prismSurface)
  writeStorage(PRISM_OPTICS_KEY, nextOptics ? '1' : '0')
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
  const nextSurface: LanyPrismSurface =
    prismOptics && cachedSnapshot.prismSurface === 'minimal'
      ? 'crystal'
      : cachedSnapshot.prismSurface
  if (cachedSnapshot.prismOptics === prismOptics && cachedSnapshot.prismSurface === nextSurface) {
    return
  }
  cachedSnapshot = { ...cachedSnapshot, prismOptics, prismSurface: nextSurface }
  writeStorage(PRISM_OPTICS_KEY, prismOptics ? '1' : '0')
  writeStorage(PRISM_SURFACE_KEY, nextSurface)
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
