import { BlurView } from 'expo-blur'
import { useContext, type ReactNode } from 'react'
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useMobileColorScheme, useMobileColors } from '../../theme/use-mobile-color-scheme'
import { AlmaBlurTargetContext } from './AlmaBlurTargetContext'

type Props = {
  children?: ReactNode
  intensity?: number
  borderRadius?: number
  strong?: boolean
  style?: StyleProp<ViewStyle>
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only'
}

/**
 * Floating frosted-glass chrome surface:
 * - Web / mobile-web: CSS `backdrop-filter: blur(32px) saturate(1.9)` over airy translucent glass.
 * - iOS: hardware UIBlurEffect + translucent tint + specular top highlight.
 * - Android 12+ (when a sibling `BlurTargetView` is supplied via `AlmaBlurTargetContext`):
 *   genuine hardware RenderEffect Gaussian blur (`dimezisBlurViewSdk31Plus`) + translucent frost
 *   with zero elevation (no gray/diamond RenderNode halo bleed).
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
  const blurTarget = useContext(AlmaBlurTargetContext)
  const isDark = scheme === 'dark'

  if (Platform.OS === 'web') {
    const webTint = isDark
      ? strong
        ? 'rgba(24, 28, 38, 0.78)'
        : 'rgba(24, 28, 38, 0.68)'
      : strong
        ? 'rgba(255, 255, 255, 0.78)'
        : 'rgba(255, 255, 255, 0.70)'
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
        ? 'rgba(24, 28, 38, 0.68)'
        : 'rgba(24, 28, 38, 0.58)'
      : strong
        ? 'rgba(255, 255, 255, 0.70)'
        : 'rgba(255, 255, 255, 0.60)'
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
          intensity={isDark ? intensity + 14 : intensity + 10}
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

  const androidBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.095)'
  if (blurTarget) {
    const androidFrostWash = isDark
      ? strong
        ? 'rgba(22, 26, 36, 0.64)'
        : 'rgba(22, 26, 36, 0.54)'
      : strong
        ? 'rgba(255, 255, 255, 0.64)'
        : 'rgba(255, 255, 255, 0.54)'
    const androidIntensity = isDark ? Math.max(intensity + 26, 70) : Math.max(intensity + 28, 72)
    return (
      <View
        pointerEvents={pointerEvents}
        style={[
          styles.base,
          {
            borderRadius,
            borderColor: androidBorder
          },
          style
        ]}
      >
        <BlurView
          pointerEvents="none"
          blurTarget={blurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
          blurReductionFactor={3}
          intensity={androidIntensity}
          tint={isDark ? 'systemUltraThinMaterialDark' : 'default'}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: androidFrostWash }]}
        />
        <View
          pointerEvents="none"
          style={[styles.topHighlight, isDark ? styles.topHighlightDark : styles.topHighlightLight]}
        />
        {children}
      </View>
    )
  }

  const androidFill = isDark
    ? strong
      ? 'rgba(28, 32, 43, 0.90)'
      : 'rgba(27, 31, 41, 0.92)'
    : strong
      ? 'rgba(255, 255, 255, 0.88)'
      : 'rgba(252, 252, 253, 0.92)'

  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        styles.base,
        {
          borderRadius,
          backgroundColor: androidFill,
          borderColor: androidBorder
        },
        style
      ]}
    >
      {children}
    </View>
  )
}

const WEB_BLUR_LIGHT_STYLE = {
  backdropFilter: 'blur(16px) saturate(1.85)',
  WebkitBackdropFilter: 'blur(16px) saturate(1.85)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 6px 20px rgba(15, 23, 42, 0.055)'
} as unknown as ViewStyle

const WEB_BLUR_DARK_STYLE = {
  backdropFilter: 'blur(16px) saturate(1.7)',
  WebkitBackdropFilter: 'blur(16px) saturate(1.7)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 6px 20px rgba(0, 0, 0, 0.28)'
} as unknown as ViewStyle

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth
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
  }
})
