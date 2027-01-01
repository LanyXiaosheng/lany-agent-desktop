import { BlurView } from 'expo-blur'
import { useEffect, useState } from 'react'
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle
} from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue
} from 'react-native-reanimated'
import { useReduceMotion } from '../../platform/accessibility/use-reduced-motion'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColorScheme } from '../../theme/use-mobile-color-scheme'

export type AlmaUnifiedSegmentOption<T extends string> = {
  id: T
  label: string
  badge?: number
}

const TRACK_PADDING = 3
const TRACK_HEIGHT = 38
const THUMB_HEIGHT = TRACK_HEIGHT - TRACK_PADDING * 2
const THUMB_SPRING = { damping: 18, stiffness: 280, mass: 0.78 } as const

/**
 * Fluid liquid-glass segmented control shared across Personal Home, Lists Hub, and Bot Panel.
 * - Web / mobile-web: GPU CSS spring transition (works reliably without Reanimated worklets).
 * - Native Android/iOS: Reanimated spring physics + subtle stretch + optional continuous swipe sync.
 */
export function AlmaUnifiedSegmentControl<T extends string>({
  options,
  value,
  onChange,
  scrollProgress,
  style
}: {
  options: readonly AlmaUnifiedSegmentOption<T>[]
  value: T
  onChange: (next: T) => void
  /** Optional continuous 0..(count-1) swipe progress for real-time finger-follow on horizontal pagers. */
  scrollProgress?: SharedValue<number>
  style?: StyleProp<ViewStyle>
}) {
  const styles = useThemedStyles(stylesSheet)
  const isDark = useMobileColorScheme() === 'dark'
  const reducedMotion = useReduceMotion()
  const [trackWidth, setTrackWidth] = useState(0)
  const count = Math.max(1, options.length)
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.id === value)
  )
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2)
  const segmentWidth = innerWidth / count
  const indexProgress = useSharedValue(activeIndex)
  const stretchX = useSharedValue(1)

  useEffect(() => {
    if (Platform.OS === 'web') {
      return
    }
    if (reducedMotion) {
      indexProgress.value = activeIndex
      stretchX.value = 1
      return
    }
    indexProgress.value = withSpring(activeIndex, THUMB_SPRING)
    stretchX.value = withSequence(
      withTiming(1.055, { duration: 110 }),
      withSpring(1, { damping: 16, stiffness: 320, mass: 0.7 })
    )
  }, [activeIndex, indexProgress, reducedMotion, stretchX])

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width)
    if (nextWidth > 0 && nextWidth !== trackWidth) {
      setTrackWidth(nextWidth)
      indexProgress.value = activeIndex
    }
  }

  const nativeThumbStyle = useAnimatedStyle(() => {
    const progress = scrollProgress ? scrollProgress.value : indexProgress.value
    const clamped = Math.max(0, Math.min(count - 1, progress))
    return {
      transform: [{ translateX: clamped * segmentWidth }, { scaleX: stretchX.value }]
    }
  }, [count, indexProgress, scrollProgress, segmentWidth, stretchX])

  const webThumbStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          width: segmentWidth,
          transform: [{ translateX: activeIndex * segmentWidth }],
          ...(reducedMotion ? {} : WEB_THUMB_TRANSITION)
        } as unknown as ViewStyle)
      : undefined

  return (
    <View style={[styles.wrap, style]}>
      <View
        accessibilityRole="tablist"
        onLayout={handleLayout}
        style={[styles.track, Platform.OS === 'web' && (isDark ? WEB_TRACK_DARK : WEB_TRACK_LIGHT)]}
      >
        {Platform.OS === 'ios' ? (
          <BlurView
            pointerEvents="none"
            intensity={36}
            tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {segmentWidth > 0 ? (
          Platform.OS === 'web' ? (
            <View
              pointerEvents="none"
              style={[styles.thumb, isDark ? WEB_THUMB_DARK : WEB_THUMB_LIGHT, webThumbStyle]}
            />
          ) : (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.thumb,
                Platform.OS === 'ios' && styles.thumbIosShadow,
                { width: segmentWidth },
                nativeThumbStyle
              ]}
            />
          )
        ) : null}
        {options.map((option) => {
          const selected = option.id === value
          return (
            <Pressable
              key={option.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) {
                  triggerSelection()
                  onChange(option.id)
                }
              }}
              style={({ pressed }) => [
                styles.item,
                pressed && !selected && styles.pressed,
                pressed && styles.itemPressedScale
              ]}
            >
              <Text style={[styles.label, selected && styles.labelActive]} numberOfLines={1}>
                {option.label}
              </Text>
              {option.badge && option.badge > 0 ? (
                <View style={[styles.badgeDot, selected && styles.badgeDotActive]} />
              ) : null}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const WEB_TRACK_LIGHT = {
  backdropFilter: 'blur(20px) saturate(1.85)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.85)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.72)'
} as unknown as ViewStyle

const WEB_TRACK_DARK = {
  backdropFilter: 'blur(20px) saturate(1.65)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.65)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)'
} as unknown as ViewStyle

const WEB_THUMB_TRANSITION = {
  transition: 'transform 280ms cubic-bezier(0.34, 1.32, 0.64, 1), width 180ms ease'
} as unknown as ViewStyle

const WEB_THUMB_LIGHT = {
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 2px 8px rgba(15, 23, 42, 0.085)'
} as unknown as ViewStyle

const WEB_THUMB_DARK = {
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 2px 8px rgba(0, 0, 0, 0.32)'
} as unknown as ViewStyle

const stylesSheet = themedStyleSheet((colors, scheme) => {
  const isDark = scheme === 'dark'
  return {
    wrap: {
      width: '100%',
      alignItems: 'center'
    },
    track: {
      position: 'relative',
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      maxWidth: 292,
      height: TRACK_HEIGHT,
      padding: TRACK_PADDING,
      borderRadius: radii.pill,
      overflow: 'hidden',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(229, 232, 239, 0.68)',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.075)'
    },
    thumb: {
      position: 'absolute',
      top: TRACK_PADDING,
      left: TRACK_PADDING,
      height: THUMB_HEIGHT,
      borderRadius: radii.pill,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.17)' : 'rgba(255, 255, 255, 0.96)',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.05)'
    },
    thumbIosShadow: {
      shadowColor: '#0f172a',
      shadowOpacity: 0.08,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 1 }
    },
    item: {
      flex: 1,
      height: THUMB_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      zIndex: 1
    },
    itemPressedScale: {
      transform: [{ scale: 0.97 }]
    },
    label: {
      fontSize: 13.5,
      lineHeight: 18,
      fontWeight: '500',
      color: colors.textMuted
    },
    labelActive: {
      color: colors.textPrimary,
      fontWeight: '700'
    },
    badgeDot: {
      width: 6,
      height: 6,
      borderRadius: radii.pill,
      backgroundColor: colors.agentQuestion
    },
    badgeDotActive: {
      transform: [{ scale: 1.08 }]
    },
    pressed: {
      opacity: feedback.pressedOpacity
    }
  }
})
