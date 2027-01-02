import './assets/renderer.css'
import './components/skydive/dive.css'

import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { applyStartupAppTheme, useAppThemePaint } from './app-shell/appearance/use-app-theme-paint'
import { buildAppFontFamily } from './app-shell/appearance/app-font-family'
import { useAppStore } from './store/index'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import { DiveIslandApp } from './components/skydive/DiveIslandApp'
import { DiveOverlayApp } from './components/skydive/DiveOverlayApp'

const params = new URLSearchParams(window.location.search)
const view = params.get('view') === 'overlay' ? 'overlay' : 'island'

// Hydrate exact app theme (Porcelain / Alabaster / Obsidian) synchronously before first paint.
let startupSettings: GlobalSettings | null = null
try {
  startupSettings = window.api.settings.getSync()
} catch {
  // Async sync below handles fallback.
}
if (startupSettings) {
  useAppStore.setState({ settings: startupSettings })
}
applyStartupAppTheme(startupSettings)
document.documentElement.style.setProperty(
  '--app-font-family',
  buildAppFontFamily(startupSettings?.appFontFamily)
)

function DiveThemeSync(): null {
  const settings = useAppStoreKey('settings')
  useAppThemePaint()

  useEffect(() => {
    let disposed = false
    const setSettings = (next: GlobalSettings): void => {
      if (!disposed) {
        useAppStore.setState({ settings: next })
      }
    }
    const offChanged = window.api?.settings?.onChanged((updates) => {
      const current = useAppStore.getState().settings
      if (current) {
        setSettings({ ...current, ...updates })
      }
    })
    void window.api?.settings
      ?.get()
      .then(setSettings)
      .catch(() => undefined)
    return () => {
      disposed = true
      offChanged?.()
    }
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--app-font-family',
      buildAppFontFamily(settings?.appFontFamily)
    )
  }, [settings])

  return null
}

const rootElement = document.getElementById('root')
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <DiveThemeSync />
      {view === 'overlay' ? <DiveOverlayApp /> : <DiveIslandApp />}
    </StrictMode>
  )
}
