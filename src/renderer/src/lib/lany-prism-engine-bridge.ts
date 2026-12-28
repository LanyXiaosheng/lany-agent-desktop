/*
 * Native Bridge for the Bundled Orca Prism Suite v1.7.1 + Obsidian Prism Optical Engine
 * Adapted from Fishkiller111/orca-prism-suite (GPL-3.0-only).
 *
 * Lazily loads ./prism-suite/{engine.js, orca-prism.css, themes.json} ONLY when a
 * Prism Suite theme is active, and tears down 100% losslessly when returning to any
 * original Lany base surface (Daylight Crystal, Warm Alabaster, Obsidian Dark, Warm
 * Charcoal, or Minimal).
 */
import type { LanyPrismSuiteThemeId } from './lany-prism-suite-themes'
import { getLanyPrismEffectsSnapshot, type LanyPrismEffectsSnapshot } from './lany-prism-effects'

type OrcaPrismApi = {
  applyTheme?: (themeId: string) => unknown
  applySubtheme?: (subthemeId: string, themeId?: string) => unknown
  refresh?: () => unknown
  destroy?: () => unknown
}

type OrcaPrismWindow = Window & {
  __orcaPrism?: OrcaPrismApi
  __orcaPrismMount?: (
    config: Record<string, unknown>,
    cssText: string,
    payload: Record<string, unknown>
  ) => OrcaPrismApi | null
}

type LoadedAssets = {
  cssText: string
  payload: {
    appVersion: string
    cssText: string
    themesMap: Record<string, unknown>
    motherThemesMap: Record<string, unknown>
    subthemesByMother: Record<string, unknown>
    themeCssById: Record<string, string>
  }
}

let assetsPromise: Promise<LoadedAssets> | null = null
let mountedEffectsKey: string | null = null
let mountedThemeId: LanyPrismSuiteThemeId | null = null
let mountedSubthemeId: string | null = null
let syncSeq = 0

function isBrowserRuntime(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false
  }
  if (import.meta.env?.MODE === 'test' || window.location.protocol === 'about:') {
    return false
  }
  return true
}

function loadEngineScript(): Promise<void> {
  const win = window as OrcaPrismWindow
  if (typeof win.__orcaPrismMount === 'function') {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    const existing = document.getElementById('lany-prism-engine-script')
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load prism engine')), {
        once: true
      })
      return
    }
    const script = document.createElement('script')
    script.id = 'lany-prism-engine-script'
    script.src = './prism-suite/engine.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load ./prism-suite/engine.js'))
    document.head.appendChild(script)
  })
}

function loadPrismAssets(): Promise<LoadedAssets> {
  if (!assetsPromise) {
    assetsPromise = Promise.all([
      loadEngineScript(),
      fetch('./prism-suite/themes.json').then((res) => {
        if (!res.ok) {
          throw new Error(`Themes fetch failed: ${res.status}`)
        }
        return res.json() as Promise<LoadedAssets['payload']>
      })
    ])
      .then(([, payload]) => ({ cssText: payload.cssText, payload }))
      .catch((err) => {
        assetsPromise = null
        throw err
      })
  }
  return assetsPromise
}

function effectsSignature(effects: LanyPrismEffectsSnapshot): string {
  return [
    effects.backdrop ? 1 : 0,
    effects.asciiMatrix ? 1 : 0,
    effects.rimLight ? 1 : 0,
    effects.mascots ? 1 : 0,
    effects.clickFx ? 1 : 0
  ].join(':')
}

export function destroyLanyPrismEngine(): void {
  if (!isBrowserRuntime()) {
    return
  }
  const win = window as OrcaPrismWindow
  try {
    win.__orcaPrism?.destroy?.()
  } catch {
    // Ignore engine cleanup errors during rapid teardown.
  }
  const staleIds = [
    'orca-prism-style',
    'orca-prism-theme-vars',
    'orca-prism-backdrop',
    'orca-prism-click-ripples',
    'orca-prism-blood-click-canvas',
    'orca-prism-cyberpunk-click-canvas',
    'orca-prism-chaos-click-canvas',
    'orca-prism-composer-altar',
    'orca-prism-blood-chat-canvas',
    'orca-prism-cyberpunk-hud',
    'orca-prism-chaos-altar',
    'orca-prism-chaos-chat-canvas',
    'orca-prism-pulse-bar',
    'orca-prism-quota-vial-popover',
    'orca-prism-tok-popover'
  ]
  for (const id of staleIds) {
    document.getElementById(id)?.remove()
  }
  document.querySelectorAll('[data-orca-prism-owned="1"]').forEach((node) => node.remove())
  const root = document.documentElement
  root.removeAttribute('data-orca-prism')
  root.removeAttribute('data-orca-theme')
  root.removeAttribute('data-orca-prism-theme')
  root.removeAttribute('data-orca-prism-subtheme')
  root.removeAttribute('data-orca-prism-fx')
  root.removeAttribute('data-orca-prism-click-fx')
  root.removeAttribute('data-orca-prism-composer-frame')
  root.removeAttribute('data-orca-prism-frame')
  root.removeAttribute('data-orca-prism-frame-variant')
  root.removeAttribute('data-orca-composer-clearance')
  mountedEffectsKey = null
  mountedThemeId = null
  mountedSubthemeId = null
}

export function syncLanyPrismEngine(
  themeId: LanyPrismSuiteThemeId | null,
  subthemeId: string | null,
  effects: LanyPrismEffectsSnapshot = getLanyPrismEffectsSnapshot()
): void {
  if (!isBrowserRuntime()) {
    return
  }
  const seq = ++syncSeq
  if (!themeId) {
    destroyLanyPrismEngine()
    return
  }

  const nextEffectsKey = effectsSignature(effects)
  const win = window as OrcaPrismWindow
  const isMounted =
    Boolean(win.__orcaPrism) && document.documentElement.getAttribute('data-orca-prism') === 'on'

  // Fast synchronous hot-swap when engine is already mounted with matching effect flags.
  if (isMounted && mountedEffectsKey === nextEffectsKey) {
    if (mountedThemeId !== themeId) {
      win.__orcaPrism?.applyTheme?.(themeId)
      mountedThemeId = themeId
      mountedSubthemeId = null
    }
    if (subthemeId && mountedSubthemeId !== subthemeId) {
      win.__orcaPrism?.applySubtheme?.(subthemeId, themeId)
      mountedSubthemeId = subthemeId
    }
    requestAnimationFrame(() => {
      win.__orcaPrism?.refresh?.()
    })
    return
  }

  void loadPrismAssets()
    .then(({ cssText, payload }) => {
      if (seq !== syncSeq) {
        return
      }
      const mount = (window as OrcaPrismWindow).__orcaPrismMount
      if (typeof mount !== 'function') {
        return
      }
      if (document.documentElement.getAttribute('data-orca-prism') === 'on') {
        destroyLanyPrismEngine()
      }
      const activeTheme = payload.themesMap[themeId] ?? payload.themesMap.obsidian
      const themeCss = payload.themeCssById[themeId] ?? ''
      const config = {
        theme: themeId,
        themeSubthemes: subthemeId ? { [themeId]: subthemeId } : {},
        homeRipple: effects.asciiMatrix,
        convAura: effects.backdrop,
        prismRim: effects.rimLight,
        mascot: effects.mascots ? 'crab' : 'off',
        smoothCaret: effects.clickFx,
        clickRipple: effects.clickFx,
        contextVial: false,
        streamTelemetry: false,
        effortSlider: false,
        usageComponent: false,
        autoCheckUpdates: false,
        autoSyncOrcaIcon: false,
        autoBridgeColdLaunch: false
      }
      const api = mount(config, cssText, {
        activeTheme,
        themeCss,
        themesMap: payload.themesMap,
        motherThemesMap: payload.motherThemesMap,
        subthemesByMother: payload.subthemesByMother,
        themeCssById: payload.themeCssById,
        appVersion: payload.appVersion
      })
      mountedEffectsKey = nextEffectsKey
      mountedThemeId = themeId
      mountedSubthemeId = subthemeId
      if (subthemeId) {
        api?.applySubtheme?.(subthemeId, themeId)
      }
      requestAnimationFrame(() => {
        api?.refresh?.()
      })
    })
    .catch(() => {
      // Keep CSS variable fallback active if asset fetch fails in offline/restricted hosts.
    })
}
