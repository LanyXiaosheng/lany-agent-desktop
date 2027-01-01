import type { ComponentType } from 'react'
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { ArrowUp } from 'lucide-react-native'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { AlmaGlassSurface } from './AlmaGlassSurface'

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>

export const ALMA_GLASS_CIRCLE_SIZE = 40

/**
 * Unified 40dp circular floating button (Personal Home, Lists Hub, and bottom corners).
 */
export function AlmaGlassCircleButton({
  icon: Icon,
  accessibilityLabel,
  badge = 0,
  active = false,
  onPress,
  style
}: {
  icon: IconComponent
  accessibilityLabel: string
  badge?: number
  active?: boolean
  onPress: () => void
  style?: StyleProp<ViewStyle>
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  return (
    <View style={[styles.circleWrap, style]}>
      <AlmaGlassSurface
        borderRadius={ALMA_GLASS_CIRCLE_SIZE / 2}
        intensity={30}
        strong={active}
        style={styles.circleGlass}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={badge > 0 ? `${accessibilityLabel}, ${badge}` : accessibilityLabel}
          accessibilityState={{ selected: active }}
          hitSlop={8}
          onPress={() => {
            triggerSelection()
            onPress()
          }}
          style={({ pressed }) => [styles.circlePress, pressed && styles.pressed]}
        >
          <Icon size={19} color={colors.textPrimary} strokeWidth={1.65} />
        </Pressable>
      </AlmaGlassSurface>
      {badge > 0 ? (
        <View pointerEvents="none" style={styles.badge}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

export type AlmaSegmentOption<T extends string> = {
  id: T
  label: string
  badge?: number
}

/**
 * Real Alma single-layer frosted-glass floating segmented pill (Chat | Today | Routines).
 * No heavy nested gray pill: crisp bold ink for selected, quiet slate for unselected.
 */
export function AlmaSegmentedPill<T extends string>({
  options,
  value,
  onChange,
  style
}: {
  options: readonly AlmaSegmentOption<T>[]
  value: T
  onChange: (next: T) => void
  style?: StyleProp<ViewStyle>
}) {
  const styles = useThemedStyles(stylesSheet)
  return (
    <AlmaGlassSurface borderRadius={radii.pill} intensity={30} style={style}>
      <View style={styles.pillTrack} accessibilityRole="tablist">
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
                styles.pillItem,
                selected && styles.pillItemActive,
                pressed && !selected && styles.pressed
              ]}
            >
              <Text
                style={[styles.pillLabel, selected && styles.pillLabelActive]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
              {option.badge && option.badge > 0 ? <View style={styles.pillDot} /> : null}
            </Pressable>
          )
        })}
      </View>
    </AlmaGlassSurface>
  )
}

/**
 * Alma's floating QueuePill: appears at top when "Needs You" scrolls out of view.
 */
export function AlmaQueuePill({
  blocked,
  done,
  accessibilityLabel,
  onPress
}: {
  blocked: number
  done: number
  accessibilityLabel: string
  onPress: () => void
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  if (blocked <= 0 && done <= 0) {
    return null
  }
  return (
    <AlmaGlassSurface borderRadius={radii.pill} intensity={34} strong>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={() => {
          triggerSelection()
          onPress()
        }}
        style={({ pressed }) => [styles.queuePill, pressed && styles.pressed]}
      >
        {blocked > 0 ? (
          <View style={styles.queueItem}>
            <View style={[styles.queueDot, { backgroundColor: colors.agentQuestion }]} />
            <Text style={styles.queueCount}>{blocked}</Text>
          </View>
        ) : null}
        {done > 0 ? (
          <View style={styles.queueItem}>
            <View style={[styles.queueDot, { backgroundColor: colors.agentDone }]} />
            <Text style={styles.queueCount}>{done}</Text>
          </View>
        ) : null}
        <ArrowUp size={13} color={colors.textSecondary} strokeWidth={2.3} />
      </Pressable>
    </AlmaGlassSurface>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  circleWrap: {
    position: 'relative',
    width: ALMA_GLASS_CIRCLE_SIZE,
    height: ALMA_GLASS_CIRCLE_SIZE
  },
  circleGlass: {
    width: ALMA_GLASS_CIRCLE_SIZE,
    height: ALMA_GLASS_CIRCLE_SIZE
  },
  circlePress: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center'
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.agentQuestion,
    borderWidth: 2,
    borderColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badgeText: {
    color: colors.onAgentQuestion,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  pillTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingHorizontal: 4,
    gap: 2
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radii.pill
  },
  pillItemActive: {
    backgroundColor: colors.glassPillActive
  },
  pillLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
    color: colors.textMuted
  },
  pillLabelActive: {
    color: colors.textPrimary,
    fontWeight: '700'
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.agentQuestion
  },
  queuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8
  },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  queueDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill
  },
  queueCount: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums']
  },
  pressed: {
    opacity: feedback.pressedOpacity,
    transform: [{ scale: 0.95 }]
  }
}))
