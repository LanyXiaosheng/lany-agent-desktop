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
 * Porcelain Liquid Glass surface — unified L1 (Soft Frost) and L2 (Deep Frost, `strong`) chrome:
 * - Web / mobile-web: calibrated CSS `backdrop-filter: blur(20–24px) saturate(1.6–1.7)` with neutral
 *   porcelain tint and top 0.5px specular highlight.
 * - iOS: hardware UIBlurEffect + calibrated neutral porcelain tint + specular top rim.
 * - Android 12+ (when a sibling `BlurTargetView` is supplied via `AlmaBlurTargetContext`):
 *   genuine hardware RenderEffect Gaussian blur (`dimezisBlurViewSdk31Plus`) + calibrated wash,
 *   zero elevation (never leaks diamond/gray RenderNode halos).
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
    // Optically matched to Android RenderEffect (intensity 66–72, wash 0.56–0.62) so scrolled text
    // refracts visibly as soft frosted silhouettes instead of washing out to flat opaque white.
    const webTint = isDark
      ? strong
        ? 'rgba(22, 25, 33, 0.64)'
        : 'rgba(22, 25, 33, 0.56)'
      : strong
        ? 'rgba(255, 255, 255, 0.62)'
        : 'rgba(255, 255, 255, 0.56)'
    const webGlass = isDark
      ? strong
        ? WEB_BLUR_DARK_STRONG
        : WEB_BLUR_DARK_SOFT
      : strong
        ? WEB_BLUR_LIGHT_STRONG
        : WEB_BLUR_LIGHT_SOFT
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
        ? 'rgba(24, 27, 35, 0.68)'
        : 'rgba(24, 27, 35, 0.60)'
      : strong
        ? 'rgba(255, 255, 255, 0.70)'
        : 'rgba(255, 255, 255, 0.62)'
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
          intensity={isDark ? intensity + 14 : intensity + 12}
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

  const androidBorder = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(28, 28, 33, 0.08)'
  if (blurTarget) {
    const androidFrostWash = isDark
      ? strong
        ? 'rgba(20, 22, 27, 0.64)'
        : 'rgba(20, 22, 27, 0.56)'
      : strong
        ? 'rgba(255, 255, 255, 0.64)'
        : 'rgba(255, 255, 255, 0.58)'
    const androidIntensity = strong ? Math.max(intensity + 28, 72) : Math.max(intensity + 24, 66)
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
      ? 'rgba(26, 29, 36, 0.92)'
      : 'rgba(26, 29, 36, 0.90)'
    : strong
      ? 'rgba(255, 255, 255, 0.93)'
      : 'rgba(255, 255, 255, 0.91)'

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

const WEB_BLUR_LIGHT_SOFT = {
  backdropFilter: 'blur(10px) saturate(1.45)',
  WebkitBackdropFilter: 'blur(10px) saturate(1.45)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.90), 0 4px 14px rgba(28, 28, 33, 0.045)'
} as unknown as ViewStyle

const WEB_BLUR_LIGHT_STRONG = {
  backdropFilter: 'blur(12px) saturate(1.55)',
  WebkitBackdropFilter: 'blur(12px) saturate(1.55)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 6px 20px rgba(28, 28, 33, 0.055)'
} as unknown as ViewStyle

const WEB_BLUR_DARK_SOFT = {
  backdropFilter: 'blur(12px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(12px) saturate(1.5)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 4px 14px rgba(0, 0, 0, 0.26)'
} as unknown as ViewStyle

const WEB_BLUR_DARK_STRONG = {
  backdropFilter: 'blur(14px) saturate(1.6)',
  WebkitBackdropFilter: 'blur(14px) saturate(1.6)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 6px 20px rgba(0, 0, 0, 0.32)'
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
    backgroundColor: 'rgba(255, 255, 255, 0.88)'
  },
  topHighlightDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)'
  },
  shadow: {
    shadowColor: '#1c1c21',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 }
  }
})
