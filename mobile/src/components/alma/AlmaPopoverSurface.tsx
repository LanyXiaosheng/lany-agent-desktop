import { BlurView } from 'expo-blur'
import { useEffect, useRef, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle
} from 'react-native'
import { useReduceMotion } from '../../platform/accessibility/use-reduced-motion'
import { useMobileColorScheme } from '../../theme/use-mobile-color-scheme'

const POP_EASING = Easing.bezier(0.22, 1, 0.36, 1)

/**
 * Unified luminous floating popover container aligned with Reference Figs 7 & 8:
 * - Zero gray screen dimming behind it (caller uses a transparent backdrop).
 * - 24dp Apple-style squircle corners + ultra-fine hairline border.
 * - Web/iOS: true frosted blur(32px) saturate(1.9) with soft ambient shadow & top specular edge.
 * - Android: clean crisp porcelain white/obsidian with ultra-fine hairline border and gentle lift
 *   (no muddy dark elevation smudge).
 */
export function AlmaPopoverSurface({
  children,
  style,
  origin = 'bottom'
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  origin?: 'top' | 'bottom'
}) {
  const scheme = useMobileColorScheme()
  const isDark = scheme === 'dark'
  const reducedMotion = useReduceMotion()
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(1)
      return
    }
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 160,
      easing: POP_EASING,
      useNativeDriver: Platform.OS !== 'web'
    })
    anim.start()
    return () => anim.stop()
  }, [progress, reducedMotion])

  const animStyle = reducedMotion
    ? undefined
    : {
        opacity: progress,
        transform: [
          {
            scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] })
          },
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [origin === 'bottom' ? 6 : -6, 0]
            })
          }
        ]
      }

  const borderColor = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(28, 28, 33, 0.075)'

  if (Platform.OS === 'web') {
    const webBg = isDark ? 'rgba(24, 27, 35, 0.90)' : 'rgba(255, 255, 255, 0.92)'
    return (
      <Animated.View
        style={[
          styles.base,
          { backgroundColor: webBg, borderColor },
          isDark ? WEB_POPOVER_DARK : WEB_POPOVER_LIGHT,
          animStyle,
          style
        ]}
      >
        {children}
      </Animated.View>
    )
  }

  if (Platform.OS === 'ios') {
    const iosTint = isDark ? 'rgba(26, 30, 40, 0.78)' : 'rgba(255, 255, 255, 0.80)'
    return (
      <Animated.View style={[styles.iosOuter, animStyle, style]}>
        <View style={[styles.base, { borderColor }]}>
          <BlurView
            pointerEvents="none"
            intensity={isDark ? 64 : 58}
            tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: iosTint }]}
          />
          {children}
        </View>
      </Animated.View>
    )
  }

  const androidBg = isDark ? '#1e222d' : '#ffffff'
  return (
    <Animated.View
      style={[
        styles.base,
        styles.androidSurface,
        { backgroundColor: androidBg, borderColor },
        animStyle,
        style
      ]}
    >
      {children}
    </Animated.View>
  )
}

const WEB_POPOVER_LIGHT = {
  backdropFilter: 'blur(28px) saturate(1.7)',
  WebkitBackdropFilter: 'blur(28px) saturate(1.7)',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 14px 36px rgba(28, 28, 33, 0.085), 0 2px 8px rgba(28, 28, 33, 0.04)'
} as unknown as ViewStyle

const WEB_POPOVER_DARK = {
  backdropFilter: 'blur(28px) saturate(1.6)',
  WebkitBackdropFilter: 'blur(28px) saturate(1.6)',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 16px 40px rgba(0, 0, 0, 0.42), 0 2px 8px rgba(0, 0, 0, 0.24)'
} as unknown as ViewStyle

const styles = StyleSheet.create({
  base: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingVertical: 8
  },
  iosOuter: {
    borderRadius: 24,
    shadowColor: '#0f172a',
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 }
  },
  androidSurface: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3
  }
})
