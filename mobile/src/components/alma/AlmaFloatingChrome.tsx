import type { ComponentType } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { ArrowUp } from 'lucide-react-native'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>

export const ALMA_GLASS_CIRCLE_SIZE = 40

/**
 * Alma-style 40pt circular floating frosted chrome control (left Search/Lists, right Memory/Settings).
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge > 0 ? `${accessibilityLabel}, ${badge}` : accessibilityLabel}
      accessibilityState={{ selected: active }}
      hitSlop={8}
      onPress={() => {
        triggerSelection()
        onPress()
      }}
      style={({ pressed }) => [
        styles.circle,
        active && styles.circleActive,
        pressed && styles.pressed,
        style
      ]}
    >
      <Icon size={19} color={colors.textPrimary} strokeWidth={2} />
      {badge > 0 ? (
        <View pointerEvents="none" style={styles.badge}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  )
}

export type AlmaSegmentOption<T extends string> = {
  id: T
  label: string
  badge?: number
}

/**
 * Alma's floating translucent segmented switcher (e.g. 对话 | 今日 | 自动化).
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
    <View style={[styles.pillTrack, style]} accessibilityRole="tablist">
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
            <Text style={[styles.pillLabel, selected && styles.pillLabelActive]} numberOfLines={1}>
              {option.label}
            </Text>
            {option.badge && option.badge > 0 ? <View style={styles.pillDot} /> : null}
          </Pressable>
        )
      })}
    </View>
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
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  circle: {
    width: ALMA_GLASS_CIRCLE_SIZE,
    height: ALMA_GLASS_CIRCLE_SIZE,
    borderRadius: radii.pill,
    backgroundColor: colors.glassSurface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2
  },
  circleActive: {
    backgroundColor: colors.glassPillActive,
    borderColor: colors.borderSubtle
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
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
    padding: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.glassPill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 13,
    borderRadius: radii.pill
  },
  pillItemActive: {
    backgroundColor: colors.glassPillActive,
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1
  },
  pillLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textSecondary
  },
  pillLabelActive: {
    color: colors.textPrimary,
    fontWeight: '600'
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
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.glassSurface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3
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
    opacity: feedback.pressedOpacity
  }
}))
