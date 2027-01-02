import { useSyncExternalStore } from 'react'
import {
  getMobileColorScheme,
  getMobileThemeStyle,
  paletteForScheme,
  subscribeMobileColorScheme,
  subscribeMobileThemeStyle,
  type MobileColorScheme,
  type MobilePalette,
  type MobileThemeStyle
} from './mobile-theme'

export function useMobileColorScheme(): MobileColorScheme {
  return useSyncExternalStore(subscribeMobileColorScheme, getMobileColorScheme)
}

export function useMobileThemeStyleValue(): MobileThemeStyle {
  return useSyncExternalStore(subscribeMobileThemeStyle, getMobileThemeStyle)
}

// One frozen palette per scheme & style, so a change is a new value React Compiler can track.
export function useMobileColors(): MobilePalette {
  const scheme = useMobileColorScheme()
  const style = useMobileThemeStyleValue()
  return paletteForScheme(scheme, style)
}
