import type { MobileColorScheme, MobilePalette } from './mobile-theme'
import type { MobileThemeStyle } from './mobile-theme-style'

const porcelainLightOverrides: Partial<MobilePalette> = {
  bgBase: '#fcfdff',
  bgPanel: '#f6f8fc',
  bgRaised: '#edf1f8',
  borderSubtle: 'rgba(15, 23, 42, 0.08)',
  separator: 'rgba(15, 23, 42, 0.065)',
  sheetSurface: '#f4f7fc',
  sheetGroup: '#ffffff',
  groupedPage: '#f4f7fc',
  glassSurface: 'rgba(255, 255, 255, 0.84)',
  glassSurfaceStrong: 'rgba(255, 255, 255, 0.92)',
  glassBorder: 'rgba(15, 23, 42, 0.08)',
  composerSurface: 'rgba(255, 255, 255, 0.88)',
  composerBorder: 'rgba(37, 99, 235, 0.14)',
  chatUserSurface: '#edf2fc',
  botUserBubbleSurface: '#edf2fc',
  chatCanvas: '#fcfdff',
  chatPanel: '#f6f8fc',
  accentBlue: '#2563eb'
}

const porcelainDarkOverrides: Partial<MobilePalette> = {
  bgBase: '#12151e',
  bgPanel: '#1a1f2c',
  bgRaised: '#23293a',
  groupedPage: '#12151e',
  sheetSurface: '#1a1f2c',
  sheetGroup: '#212737',
  chatCanvas: '#12151e',
  chatPanel: '#1b202d',
  accentBlue: '#3b82f6'
}

const obsidianDarkOverrides: Partial<MobilePalette> = {
  bgBase: '#0b0d12',
  bgPanel: '#121620',
  bgRaised: '#1b2130',
  borderSubtle: 'rgba(255, 255, 255, 0.1)',
  separator: 'rgba(255, 255, 255, 0.075)',
  sheetSurface: '#121620',
  sheetGroup: '#171c29',
  groupedPage: '#0b0d12',
  glassSurface: 'rgba(16, 20, 30, 0.78)',
  glassSurfaceStrong: 'rgba(18, 23, 35, 0.88)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  composerSurface: 'rgba(18, 22, 34, 0.86)',
  composerBorder: 'rgba(59, 130, 246, 0.22)',
  chatUserSurface: '#1f2638',
  botUserBubbleSurface: '#1f2638',
  chatCanvas: '#0b0d12',
  chatPanel: '#141926',
  accentBlue: '#3b82f6'
}

const obsidianLightOverrides: Partial<MobilePalette> = {
  bgBase: '#f8f9fb',
  bgPanel: '#f1f3f8',
  bgRaised: '#e7ebf3',
  groupedPage: '#eff1f6',
  sheetSurface: '#eff1f6',
  sheetGroup: '#ffffff',
  textPrimary: '#0f172a',
  accentBlue: '#1d4ed8'
}

export function buildMobileThemePalettes(
  darkColors: MobilePalette,
  lightColors: MobilePalette
): Record<MobileThemeStyle, Record<MobileColorScheme, MobilePalette>> {
  return {
    liquid: { dark: darkColors, light: lightColors },
    porcelain: {
      dark: { ...darkColors, ...porcelainDarkOverrides },
      light: { ...lightColors, ...porcelainLightOverrides }
    },
    obsidian: {
      dark: { ...darkColors, ...obsidianDarkOverrides },
      light: { ...lightColors, ...obsidianLightOverrides }
    }
  }
}
