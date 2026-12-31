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
 * High-legibility floating frosted surface:
 * - iOS: hardware-accelerated UIBlurEffect + milky tint (60fps, zero stutter).
 * - Web: CSS backdrop-filter blur + milky tint.
 * - Android: crisp milky frosted porcelain card without dimezisBlurView software re-captures
 *   (which caused FlatList scroll jank & text bleed on Android), paired with soft canvas edge veils.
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
  const tintColor = strong ? colors.glassSurfaceStrong : colors.glassSurface

  if (Platform.OS === 'web') {
    return (
      <View
        pointerEvents={pointerEvents}
        style={[
          styles.base,
          {
            borderRadius,
            backgroundColor: tintColor,
            borderColor: colors.glassBorder
          },
          WEB_BLUR_STYLE,
          style
        ]}
      >
        {children}
      </View>
    )
  }

  if (Platform.OS === 'ios') {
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
          intensity={isDark ? intensity + 8 : intensity}
          tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tintColor }]}
        />
        {children}
      </View>
    )
  }

  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        styles.base,
        styles.androidCard,
        {
          borderRadius,
          backgroundColor: tintColor,
          borderColor: colors.glassBorder
        },
        style
      ]}
    >
      {children}
    </View>
  )
}

const WEB_BLUR_STYLE = {
  backdropFilter: 'blur(24px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(24px) saturate(1.5)',
  boxShadow: '0 4px 20px rgba(15, 23, 42, 0.06)'
} as unknown as ViewStyle

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderWidth: 1
  },
  shadow: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 3 }
  },
  androidCard: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2
  }
})
