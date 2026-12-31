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
 * Frosted translucent glass card/pill powered by native backdrop blur on iOS/Android
 * (dimezisBlurView on Android 12+) with graceful translucent glass fallback on Web/older OS.
 */
export function AlmaGlassSurface({
  children,
  intensity = 34,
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

  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        styles.base,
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
        experimentalBlurMethod="dimezisBlurView"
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

const WEB_BLUR_STYLE = {
  backdropFilter: 'blur(20px) saturate(1.4)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.4)'
} as unknown as ViewStyle

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderWidth: 1
  }
})
