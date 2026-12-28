import { useSyncExternalStore } from 'react'

export type LanyPrismEffectsSnapshot = {
  /** WebGL2 Horizon Aurora breathing glow along the bottom edge (`convAura`). */
  backdrop: boolean
  /** Background shimmering ASCII character ripple matrix (`homeRipple`, off by default). */
  asciiMatrix: boolean
  /** 300Hz Prismatic Rim Canvas along the composer edge (`prismRim`). */
  rimLight: boolean
  /** Authentic L1/L2/L3 draggable/stackable theme mascots (`mascot`). */
  mascots: boolean
  /** Theme-signature click FX & smooth gliding caret (`clickRipple` + `smoothCaret`). */
  clickFx: boolean
}

const BACKDROP_KEY = 'lany.ui.prismEffects.backdrop'
const ASCII_MATRIX_KEY = 'lany.ui.prismEffects.asciiMatrix'
const RIM_LIGHT_KEY = 'lany.ui.prismEffects.rimLight'
const MASCOTS_KEY = 'lany.ui.prismEffects.mascots'
const CLICK_FX_KEY = 'lany.ui.prismEffects.clickFx'

const listeners = new Set<() => void>()

function readFlag(key: string, defaultOn: boolean): boolean {
  try {
    if (typeof window === 'undefined') {
      return defaultOn
    }
    const raw = window.localStorage.getItem(key)
    if (raw === null) {
      return defaultOn
    }
    return raw !== '0'
  } catch {
    return defaultOn
  }
}

function writeFlag(key: string, enabled: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, enabled ? '1' : '0')
    }
  } catch {
    // Ignore storage errors in tests.
  }
}

let cachedEffects: LanyPrismEffectsSnapshot = {
  backdrop: readFlag(BACKDROP_KEY, true),
  asciiMatrix: readFlag(ASCII_MATRIX_KEY, false),
  rimLight: readFlag(RIM_LIGHT_KEY, true),
  mascots: readFlag(MASCOTS_KEY, true),
  clickFx: readFlag(CLICK_FX_KEY, true)
}

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function getLanyPrismEffectsSnapshot(): LanyPrismEffectsSnapshot {
  return cachedEffects
}

function updateEffect(key: string, patch: Partial<LanyPrismEffectsSnapshot>): void {
  const next = { ...cachedEffects, ...patch }
  const changed = Object.keys(patch).some(
    (k) =>
      cachedEffects[k as keyof LanyPrismEffectsSnapshot] !==
      next[k as keyof LanyPrismEffectsSnapshot]
  )
  if (!changed) {
    return
  }
  cachedEffects = next
  writeFlag(key, Boolean(Object.values(patch)[0]))
  emit()
}

export function setLanyPrismBackdropEnabled(backdrop: boolean): void {
  updateEffect(BACKDROP_KEY, { backdrop })
}

export function setLanyPrismAsciiMatrixEnabled(asciiMatrix: boolean): void {
  updateEffect(ASCII_MATRIX_KEY, { asciiMatrix })
}

export function setLanyPrismRimLightEnabled(rimLight: boolean): void {
  updateEffect(RIM_LIGHT_KEY, { rimLight })
}

export function setLanyPrismMascotsEnabled(mascots: boolean): void {
  updateEffect(MASCOTS_KEY, { mascots })
}

export function setLanyPrismClickFxEnabled(clickFx: boolean): void {
  updateEffect(CLICK_FX_KEY, { clickFx })
}

export function subscribeLanyPrismEffects(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useLanyPrismEffects(): LanyPrismEffectsSnapshot {
  return useSyncExternalStore(
    subscribeLanyPrismEffects,
    getLanyPrismEffectsSnapshot,
    getLanyPrismEffectsSnapshot
  )
}
