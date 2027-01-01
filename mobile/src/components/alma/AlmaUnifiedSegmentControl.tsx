import { BlurView } from 'expo-blur'
import { useEffect, useRef, useState } from 'react'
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
  withSpring,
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
// Elastic magnetic-droplet spring: quick launch, gentle overshoot, crisp settle.
const THUMB_SPRING = { damping: 13.5, stiffness: 250, mass: 0.68 } as const
const WEB_STRETCH_MS = 135

/**
 * Fluid liquid-droplet segmented control shared across Personal Home, Lists Hub, and Bot Panel.
 * - Native Android/iOS: UI-thread Reanimated spring + volume-conserving water-drop stretch mid-flight
 *   and gentle glass-wall squish on arrival, plus optional real-time finger-follow via `scrollProgress`.
 * - Web / mobile-web: decoupled 2-layer GPU CSS transition (overshoot glide + water-drop stretch/plump).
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
  const [webStretching, setWebStretching] = useState(false)
  const count = Math.max(1, options.length)
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.id === value)
  )
  const prevIndexRef = useRef(activeIndex)
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2)
  const segmentWidth = innerWidth / count
  const indexProgress = useSharedValue(activeIndex)

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (prevIndexRef.current !== activeIndex) {
        prevIndexRef.current = activeIndex
        if (!reducedMotion) {
          setWebStretching(true)
          const timer = setTimeout(() => setWebStretching(false), WEB_STRETCH_MS)
          return () => clearTimeout(timer)
        }
      }
      return
    }
    prevIndexRef.current = activeIndex
    if (reducedMotion) {
      indexProgress.value = activeIndex
      return
    }
    indexProgress.value = withSpring(activeIndex, THUMB_SPRING)
  }, [activeIndex, indexProgress, reducedMotion])

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width)
    if (nextWidth > 0 && nextWidth !== trackWidth) {
      setTrackWidth(nextWidth)
      indexProgress.value = activeIndex
    }
  }

  const nativeThumbStyle = useAnimatedStyle(() => {
    const raw = scrollProgress ? scrollProgress.value : indexProgress.value
    const maxIndex = count - 1
    // Allow subtle magnetic overshoot within the track bounds before clamping.
    const clamped = Math.max(-0.08, Math.min(maxIndex + 0.08, raw))
    if (reducedMotion) {
      const safe = Math.max(0, Math.min(maxIndex, raw))
      return { transform: [{ translateX: safe * segmentWidth }] }
    }
    const over = raw < 0 ? -raw : raw > maxIndex ? raw - maxIndex : 0
    let scaleX = 1
    let scaleY = 1
    if (over > 0) {
      // Soft water-drop squish when kissing the outer glass wall of the capsule.
      const squish = Math.min(over, 0.12) * 0.52
      scaleX = 1 - squish
      scaleY = 1 + squish * 0.6
    } else {
      // Volume-conserving horizontal stretch as the droplet bridges two tabs.
      const travel = Math.abs(clamped - Math.round(clamped))
      const stretch = Math.sin(Math.min(travel, 0.5) * Math.PI)
      scaleX = 1 + stretch * 0.18
      scaleY = 1 - stretch * 0.12
    }
    return {
      transform: [{ translateX: clamped * segmentWidth }, { scaleX }, { scaleY }]
    }
  }, [count, indexProgress, reducedMotion, scrollProgress, segmentWidth])

  const webThumbSlideStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          width: segmentWidth,
          transform: [{ translateX: activeIndex * segmentWidth }],
          ...(reducedMotion ? {} : WEB_SLIDE_TRANSITION)
        } as unknown as ViewStyle)
      : undefined

  const webThumbDropletStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          transform:
            webStretching && !reducedMotion
              ? [{ scaleX: 1.18 }, { scaleY: 0.87 }]
              : [{ scaleX: 1 }, { scaleY: 1 }],
          ...(reducedMotion ? {} : webStretching ? WEB_STRETCH_IN : WEB_STRETCH_OUT)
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
            <View pointerEvents="none" style={[styles.thumbSlot, webThumbSlideStyle]}>
              <View
                style={[
                  styles.thumbBody,
                  isDark ? WEB_THUMB_DARK : WEB_THUMB_LIGHT,
                  webThumbDropletStyle
                ]}
              />
            </View>
          ) : (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.thumbSlot,
                styles.thumbBody,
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
  WebkitBackdropFilter: 'blur(20px) saturate(1.85)'
} as unknown as ViewStyle

const WEB_TRACK_DARK = {
  backdropFilter: 'blur(20px) saturate(1.65)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.65)'
} as unknown as ViewStyle

const WEB_SLIDE_TRANSITION = {
  transition: 'transform 340ms cubic-bezier(0.26, 1.38, 0.52, 1), width 180ms ease'
} as unknown as ViewStyle

const WEB_STRETCH_IN = {
  transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)'
} as unknown as ViewStyle

const WEB_STRETCH_OUT = {
  transition: 'transform 280ms cubic-bezier(0.34, 1.62, 0.54, 1)'
} as unknown as ViewStyle

const WEB_THUMB_LIGHT = {
  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.085)'
} as unknown as ViewStyle

const WEB_THUMB_DARK = {
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.32)'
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
    thumbSlot: {
      position: 'absolute',
      top: TRACK_PADDING,
      bottom: TRACK_PADDING,
      left: TRACK_PADDING
    },
    thumbBody: {
      width: '100%',
      height: '100%',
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
      height: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      zIndex: 1
    },
    itemPressedScale: {
      transform: [{ scale: 0.96 }]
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
