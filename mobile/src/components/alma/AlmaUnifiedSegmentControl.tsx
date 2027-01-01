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
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'
import { useReduceMotion } from '../../platform/accessibility/use-reduced-motion'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'

export type AlmaUnifiedSegmentOption<T extends string> = {
  id: T
  label: string
  badge?: number
}

const TRACK_PADDING = 3
const TRACK_HEIGHT = 38
const THUMB_HEIGHT = TRACK_HEIGHT - TRACK_PADDING * 2
const SPRING_CURVE = Easing.bezier(0.22, 1, 0.36, 1)

/**
 * Pixel-identical unified segmented control shared by Personal Home (`对话 | 今日 | 例行任务`)
 * and Lists Hub (`智能体 | 工作区 | 桌面`).
 * Centered 288×38 frosted glass track with an animated floating white thumb.
 */
export function AlmaUnifiedSegmentControl<T extends string>({
  options,
  value,
  onChange,
  style
}: {
  options: readonly AlmaUnifiedSegmentOption<T>[]
  value: T
  onChange: (next: T) => void
  style?: StyleProp<ViewStyle>
}) {
  const styles = useThemedStyles(stylesSheet)
  const reducedMotion = useReduceMotion()
  const [trackWidth, setTrackWidth] = useState(0)
  const count = Math.max(1, options.length)
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.id === value)
  )
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2)
  const segmentWidth = innerWidth / count
  const translateX = useSharedValue(activeIndex * segmentWidth)

  useEffect(() => {
    if (segmentWidth <= 0) {
      return
    }
    const target = activeIndex * segmentWidth
    if (reducedMotion) {
      translateX.value = target
    } else {
      translateX.value = withTiming(target, { duration: 240, easing: SPRING_CURVE })
    }
  }, [activeIndex, reducedMotion, segmentWidth, translateX])

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width)
    if (nextWidth > 0 && nextWidth !== trackWidth) {
      setTrackWidth(nextWidth)
      const nextSegment = Math.max(0, nextWidth - TRACK_PADDING * 2) / count
      translateX.value = activeIndex * nextSegment
    }
  }

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }]
  }))

  return (
    <View style={[styles.wrap, style]}>
      <View
        accessibilityRole="tablist"
        onLayout={handleLayout}
        style={[styles.track, Platform.OS === 'web' && WEB_TRACK_BLUR]}
      >
        {segmentWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.thumb,
              Platform.OS === 'web' && WEB_THUMB_SHADOW,
              { width: segmentWidth },
              thumbStyle
            ]}
          />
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
              style={({ pressed }) => [styles.item, pressed && !selected && styles.pressed]}
            >
              <Text style={[styles.label, selected && styles.labelActive]} numberOfLines={1}>
                {option.label}
              </Text>
              {option.badge && option.badge > 0 ? <View style={styles.badgeDot} /> : null}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const WEB_TRACK_BLUR = {
  backdropFilter: 'blur(24px) saturate(1.7)',
  WebkitBackdropFilter: 'blur(24px) saturate(1.7)'
} as unknown as ViewStyle

const WEB_THUMB_SHADOW = {
  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.08)'
} as unknown as ViewStyle

const stylesSheet = themedStyleSheet((colors) => ({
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
    backgroundColor: colors.glassPill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder
  },
  thumb: {
    position: 'absolute',
    top: TRACK_PADDING,
    left: TRACK_PADDING,
    height: THUMB_HEIGHT,
    borderRadius: radii.pill,
    backgroundColor: colors.glassPillActive,
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1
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
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
