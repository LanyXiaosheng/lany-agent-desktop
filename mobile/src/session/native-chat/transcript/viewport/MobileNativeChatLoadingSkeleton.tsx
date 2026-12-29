import { View } from 'react-native'
import { MotionView } from '../../../../components/motion/css-transition'
import { useReduceMotion } from '../../../../platform/accessibility/use-reduced-motion'
import { radii, spacing } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { createPulseLoop } from '../../../../ui/motion/loop-motion'

const SKELETON_PULSE = createPulseLoop({ duration: 1200, minOpacity: 0.45 })

/**
 * Calm Porcelain conversation skeleton shown while a chat transcript loads,
 * eliminating stark blank white flashes on chat entry.
 */
export function MobileNativeChatLoadingSkeleton() {
  const styles = useThemedStyles(stylesSheet)
  const reduceMotion = useReduceMotion()
  return (
    <MotionView
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.wrap, !reduceMotion && SKELETON_PULSE]}
    >
      <View style={styles.userBubble} />
      <View style={styles.botGroup}>
        <View style={styles.botAvatar} />
        <View style={styles.botLines}>
          <View style={[styles.line, styles.lineLong]} />
          <View style={[styles.line, styles.lineMedium]} />
          <View style={[styles.line, styles.lineShort]} />
        </View>
      </View>
      <View style={[styles.userBubble, styles.userBubbleShort]} />
      <View style={styles.botGroup}>
        <View style={styles.botAvatar} />
        <View style={styles.botLines}>
          <View style={[styles.line, styles.lineMedium]} />
          <View style={[styles.line, styles.lineLong]} />
        </View>
      </View>
    </MotionView>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  wrap: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: 18
  },
  userBubble: {
    alignSelf: 'flex-end',
    width: '56%',
    height: 38,
    borderRadius: 18,
    backgroundColor: colors.translucentFill
  },
  userBubbleShort: {
    width: '38%'
  },
  botGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  botAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.translucentFill
  },
  botLines: {
    flex: 1,
    gap: 8,
    paddingTop: 2
  },
  line: {
    height: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.translucentFill
  },
  lineLong: { width: '82%' },
  lineMedium: { width: '64%' },
  lineShort: { width: '44%' }
}))
