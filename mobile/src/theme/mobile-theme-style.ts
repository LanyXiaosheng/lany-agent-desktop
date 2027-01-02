import AsyncStorage from '@react-native-async-storage/async-storage'
import { useSyncExternalStore } from 'react'
import {
  applyMobileThemeStyle,
  getMobileThemeStyle,
  subscribeMobileThemeStyle,
  type MobileThemeStyle
} from './mobile-theme'

export type { MobileThemeStyle }

export const THEME_STYLE_STORAGE_KEY = 'lany:theme-style'

let hydrated = false
let chosenThisLaunch = false

function isThemeStyle(value: unknown): value is MobileThemeStyle {
  return value === 'liquid' || value === 'porcelain' || value === 'obsidian'
}

export function startMobileThemeStyle(): Promise<void> {
  if (hydrated) {
    return Promise.resolve()
  }
  hydrated = true
  return AsyncStorage.getItem(THEME_STYLE_STORAGE_KEY)
    .then((stored) => {
      if (!chosenThisLaunch && isThemeStyle(stored)) {
        applyMobileThemeStyle(stored)
      }
    })
    .catch(() => undefined)
}

export function setMobileThemeStyle(next: MobileThemeStyle): Promise<void> {
  chosenThisLaunch = true
  applyMobileThemeStyle(next)
  return AsyncStorage.setItem(THEME_STYLE_STORAGE_KEY, next)
}

export function useMobileThemeStyle(): MobileThemeStyle {
  return useSyncExternalStore(subscribeMobileThemeStyle, getMobileThemeStyle)
}
