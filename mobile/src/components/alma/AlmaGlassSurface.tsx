import { BlurView } from 'expo-blur'
import type { ReactNode } from 'react'
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useMobileColorScheme, useMobileColors } from '../../theme/use-mobile-color-scheme'

type Props = {
  children?: ReactNode
  intensity?: number
  borderRadius?: number
  strong?: boolean
  style?: StyleProp<ViewStyle>
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only'
}

/**
 * Airy liquid-glass floating chrome surface (v0.0.85):
 * - Web / mobile-web: true CSS backdrop-filter blur(28px) saturate(1.85) with 66%/76% glass tint
 *   and subtle specular top highlight so scrolled transcript content diffuses cleanly underneath.
 * - iOS: hardware-accelerated UIBlurEffect + airy translucent tint.
 * - Android: 60fps hardware-friendly translucent porcelain glass (80%/88%) + top specular edge,
 *   avoiding dimezisBlurView software re-capture jank during FlatList scrolling.
 */
export function AlmaGlassSurface({
  children,
  intensity = 42,
  borderRadius = 24,
  strong = false,
  style,
  pointerEvents
}: Props) {
  const colors = useMobileColors()
  const scheme = useMobileColorScheme()
  const isDark = scheme === 'dark'

  if (Platform.OS === 'web') {
    const webTint = isDark
      ? strong
        ? 'rgba(22, 26, 36, 0.76)'
        : 'rgba(22, 26, 36, 0.64)'
      : strong
        ? 'rgba(255, 255, 255, 0.76)'
        : 'rgba(255, 255, 255, 0.66)'
    const webGlass = isDark ? WEB_BLUR_DARK_STYLE : WEB_BLUR_LIGHT_STYLE
    return (
      <View
        pointerEvents={pointerEvents}
        style={[
          styles.base,
          {
            borderRadius,
            backgroundColor: webTint,
            borderColor: colors.glassBorder
          },
          webGlass,
          style
        ]}
      >
        {children}
      </View>
    )
  }

  if (Platform.OS === 'ios') {
    const iosTint = isDark
      ? strong
        ? 'rgba(22, 26, 36, 0.68)'
        : 'rgba(22, 26, 36, 0.56)'
      : strong
        ? 'rgba(255, 255, 255, 0.70)'
        : 'rgba(255, 255, 255, 0.58)'
    return (
      <View
        pointerEvents={pointerEvents}
        style={[
          styles.base,
          styles.shadow,
          {
            borderRadius,
            borderColor: colors.glassBorder
          },
          style
        ]}
      >
        <BlurView
          pointerEvents="none"
          intensity={isDark ? intensity + 12 : intensity + 6}
          tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: iosTint }]}
        />
        <View
          pointerEvents="none"
          style={[styles.topHighlight, isDark ? styles.topHighlightDark : styles.topHighlightLight]}
        />
        {children}
      </View>
    )
  }

  const androidTint = isDark
    ? strong
      ? 'rgba(24, 28, 38, 0.88)'
      : 'rgba(24, 28, 38, 0.80)'
    : strong
      ? 'rgba(255, 255, 255, 0.88)'
      : 'rgba(255, 255, 255, 0.80)'

  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        styles.base,
        styles.androidCard,
        {
          borderRadius,
          backgroundColor: androidTint,
          borderColor: colors.glassBorder
        },
        style
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.topHighlight, isDark ? styles.topHighlightDark : styles.topHighlightLight]}
      />
      {children}
    </View>
  )
}

const WEB_BLUR_LIGHT_STYLE = {
  backdropFilter: 'blur(28px) saturate(1.85)',
  WebkitBackdropFilter: 'blur(28px) saturate(1.85)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 8px 24px rgba(15, 23, 42, 0.065)'
} as unknown as ViewStyle

const WEB_BLUR_DARK_STYLE = {
  backdropFilter: 'blur(28px) saturate(1.65)',
  WebkitBackdropFilter: 'blur(28px) saturate(1.65)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 24px rgba(0, 0, 0, 0.28)'
} as unknown as ViewStyle

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderWidth: 1
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: StyleSheet.hairlineWidth
  },
  topHighlightLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)'
  },
  topHighlightDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)'
  },
  shadow: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 }
  },
  androidCard: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2
  }
})
