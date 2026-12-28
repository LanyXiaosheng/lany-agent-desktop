// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import {
  applyLanyPreferencesToDocument,
  getLanyPreferencesSnapshot,
  LANY_PRISM_ACCENTS,
  LANY_PRISM_SURFACES,
  parseLanyPrismSurface,
  parseLanyThemePreset,
  setLanyPrismOptics,
  setLanyPrismSuiteSubtheme,
  setLanyPrismSuiteTheme,
  setLanyPrismSurface,
  setLanyThemePreset
} from './lany-preferences'
import {
  LANY_PRISM_SUITE_DARK_THEMES,
  LANY_PRISM_SUITE_LIGHT_THEMES,
  LANY_PRISM_SUITE_THEMES,
  parseLanyPrismSuiteTheme
} from './lany-prism-suite-themes'
import {
  getLanyPrismEffectsSnapshot,
  setLanyPrismAsciiMatrixEnabled,
  setLanyPrismBackdropEnabled,
  setLanyPrismClickFxEnabled,
  setLanyPrismMascotsEnabled,
  setLanyPrismRimLightEnabled
} from './lany-prism-effects'

describe('lany-preferences (Obsidian Prism)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.lanyPreset
    delete document.documentElement.dataset.lanyPrismSurface
    delete document.documentElement.dataset.lanyOptics
    delete document.documentElement.dataset.lanyPrismSuite
    delete document.documentElement.dataset.lanyPrismSuiteMode
    delete document.documentElement.dataset.lanyPrismSubtheme
    setLanyThemePreset('cobalt')
    setLanyPrismSurface('crystal')
  })

  it('exposes the 5 Prism accents and 4 optical surfaces', () => {
    expect(LANY_PRISM_ACCENTS.map((item) => item.id)).toEqual([
      'cobalt',
      'iris',
      'borealis',
      'amber',
      'mono'
    ])
    expect(LANY_PRISM_SURFACES.map((item) => item.id)).toEqual([
      'crystal',
      'alabaster',
      'obsidian',
      'charcoal'
    ])
  })

  it('parses Prism presets and migrates legacy indigo to iris', () => {
    expect(parseLanyThemePreset('cobalt')).toBe('cobalt')
    expect(parseLanyThemePreset('iris')).toBe('iris')
    expect(parseLanyThemePreset('borealis')).toBe('borealis')
    expect(parseLanyThemePreset('amber')).toBe('amber')
    expect(parseLanyThemePreset('mono')).toBe('mono')
    expect(parseLanyThemePreset('indigo')).toBe('iris')
    expect(parseLanyThemePreset('unknown')).toBe('cobalt')
    expect(parseLanyThemePreset(null)).toBe('cobalt')
  })

  it('parses Prism optical surfaces with crystal fallback', () => {
    expect(parseLanyPrismSurface('minimal')).toBe('minimal')
    expect(parseLanyPrismSurface('crystal')).toBe('crystal')
    expect(parseLanyPrismSurface('alabaster')).toBe('alabaster')
    expect(parseLanyPrismSurface('obsidian')).toBe('obsidian')
    expect(parseLanyPrismSurface('charcoal')).toBe('charcoal')
    expect(parseLanyPrismSurface('invalid')).toBe('crystal')
    expect(parseLanyPrismSurface(null)).toBe('crystal')
  })

  it('syncs dataset attributes when switching between Prism surfaces and minimal mode', () => {
    setLanyThemePreset('borealis')
    setLanyPrismSurface('obsidian')

    expect(getLanyPreferencesSnapshot()).toMatchObject({
      themePreset: 'borealis',
      prismSurface: 'obsidian',
      prismOptics: true
    })
    expect(document.documentElement.dataset.lanyPreset).toBe('borealis')
    expect(document.documentElement.dataset.lanyPrismSurface).toBe('obsidian')
    expect(document.documentElement.dataset.lanyOptics).toBe('prism')

    setLanyPrismSurface('minimal')
    expect(getLanyPreferencesSnapshot()).toMatchObject({
      prismSurface: 'minimal',
      prismOptics: false
    })
    expect(document.documentElement.dataset.lanyPrismSurface).toBe('minimal')
    expect(document.documentElement.dataset.lanyOptics).toBeUndefined()

    // Re-enabling prism optics from minimal automatically promotes to crystal surface.
    setLanyPrismOptics(true)
    expect(getLanyPreferencesSnapshot()).toMatchObject({
      prismSurface: 'crystal',
      prismOptics: true
    })
    expect(document.documentElement.dataset.lanyOptics).toBe('prism')

    applyLanyPreferencesToDocument()
    expect(document.documentElement.dataset.lanyPrismSurface).toBe('crystal')
  })

  it('registers all 6 Light Prism + 9 Dark Orca Prism Suite themes and 14 flagship subthemes', () => {
    expect(LANY_PRISM_SUITE_LIGHT_THEMES.map((item) => item.id)).toEqual([
      'ag-porcelain',
      'sakura-daylight',
      'celadon-jade',
      'morning-parchment',
      'champagne-atelier',
      'iris-cloud'
    ])
    expect(LANY_PRISM_SUITE_DARK_THEMES.map((item) => item.id)).toEqual([
      'obsidian',
      'vampire',
      'ember',
      'sakura-noir',
      'cyber-jade',
      'aurum-sovereign',
      'cyberpunk-2077',
      'bloodborne',
      'warhammer-chaos'
    ])
    const subthemeCount = LANY_PRISM_SUITE_THEMES.reduce(
      (sum, item) => sum + (item.subthemes?.length ?? 0),
      0
    )
    expect(subthemeCount).toBe(14)
    expect(parseLanyPrismSuiteTheme('ag-porcelain')).toBe('ag-porcelain')
    expect(parseLanyPrismSuiteTheme('cyberpunk-2077')).toBe('cyberpunk-2077')
    expect(parseLanyPrismSuiteTheme('invalid')).toBeNull()
    expect(parseLanyPrismSuiteTheme(null)).toBeNull()
  })

  it('applies Light & Dark Prism Suite theme + subtheme variables and tears them down losslessly', () => {
    setLanyPrismSuiteTheme('ag-porcelain')
    expect(document.documentElement.dataset.lanyPrismSuite).toBe('ag-porcelain')
    expect(document.documentElement.dataset.lanyPrismSuiteMode).toBe('light')
    expect(document.documentElement.style.getPropertyValue('--op-bg-1')).toBe('#FFFFFF')

    setLanyPrismSuiteTheme('warhammer-chaos')
    expect(getLanyPreferencesSnapshot()).toMatchObject({
      prismSuiteTheme: 'warhammer-chaos',
      prismSuiteSubtheme: 'chaos-daemons',
      prismOptics: true
    })
    expect(document.documentElement.dataset.lanyPrismSuite).toBe('warhammer-chaos')
    expect(document.documentElement.dataset.lanyPrismSuiteMode).toBe('dark')
    expect(document.documentElement.dataset.lanyPrismSubtheme).toBe('chaos-daemons')
    expect(document.documentElement.style.getPropertyValue('--op-bg-1')).toBe('#0B070C')
    expect(
      document.documentElement.style.getPropertyValue('--lany-prism-sub-quadrant-tl')
    ).not.toBe('')

    setLanyPrismSuiteSubtheme('khorne')
    expect(getLanyPreferencesSnapshot().prismSuiteSubtheme).toBe('khorne')
    expect(document.documentElement.dataset.lanyPrismSubtheme).toBe('khorne')
    expect(document.documentElement.style.getPropertyValue('--op-accent')).toBe('#D9983C')
    // Quadrant overrides from chaos-daemons are removed when switching to khorne.
    expect(document.documentElement.style.getPropertyValue('--lany-prism-sub-quadrant-tl')).toBe('')

    // Switching back to any existing base surface tears down all suite attributes and CSS vars.
    setLanyPrismSurface('crystal')
    expect(getLanyPreferencesSnapshot()).toMatchObject({
      prismSurface: 'crystal',
      prismSuiteTheme: null,
      prismSuiteSubtheme: null,
      prismOptics: true
    })
    expect(document.documentElement.dataset.lanyPrismSuite).toBeUndefined()
    expect(document.documentElement.dataset.lanyPrismSuiteMode).toBeUndefined()
    expect(document.documentElement.dataset.lanyPrismSubtheme).toBeUndefined()
    expect(document.documentElement.style.getPropertyValue('--op-bg-1')).toBe('')
    expect(document.documentElement.style.getPropertyValue('--op-accent')).toBe('')
    expect(document.documentElement.style.getPropertyValue('--lany-prism-chat-user-bg')).toBe('')
  })

  it('controls native Prism engine effect flags cleanly (ASCII matrix off by default)', () => {
    expect(getLanyPrismEffectsSnapshot().asciiMatrix).toBe(false)
    setLanyPrismBackdropEnabled(false)
    setLanyPrismAsciiMatrixEnabled(true)
    setLanyPrismRimLightEnabled(false)
    setLanyPrismMascotsEnabled(false)
    setLanyPrismClickFxEnabled(false)
    expect(getLanyPrismEffectsSnapshot()).toEqual({
      backdrop: false,
      asciiMatrix: true,
      rimLight: false,
      mascots: false,
      clickFx: false
    })

    setLanyPrismBackdropEnabled(true)
    setLanyPrismAsciiMatrixEnabled(false)
    setLanyPrismRimLightEnabled(true)
    setLanyPrismMascotsEnabled(true)
    setLanyPrismClickFxEnabled(true)
    expect(getLanyPrismEffectsSnapshot()).toEqual({
      backdrop: true,
      asciiMatrix: false,
      rimLight: true,
      mascots: true,
      clickFx: true
    })
  })
})
