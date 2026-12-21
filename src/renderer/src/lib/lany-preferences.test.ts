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
  setLanyPrismSurface,
  setLanyThemePreset
} from './lany-preferences'

describe('lany-preferences (Obsidian Prism)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.lanyPreset
    delete document.documentElement.dataset.lanyPrismSurface
    delete document.documentElement.dataset.lanyOptics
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
})
