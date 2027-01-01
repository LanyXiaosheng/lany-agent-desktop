import { useContext, useEffect, useRef } from 'react'
import { Animated, Easing, Platform, Pressable, View } from 'react-native'
import { ArrowDown } from 'lucide-react-native'
import { AlmaGlassSurface } from '../../../components/alma/AlmaGlassSurface'
import { AlmaSessionWorkspaceContext } from '../../alma-session-workspace-context'
import { SHEET_CURVE } from '../../../components/motion/sheet-motion-values'
import { useReduceMotion } from '../../../platform/accessibility/use-reduced-motion'
import { feedback } from '../../../theme/mobile-theme'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import { stylesSheet } from '../mobile-native-chat-view-styles'
import { MobileEdgeFade } from '../../../components/list/MobileEdgeFade'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { useThemedStyles } from '../../../theme/themed-styles'

const JUMP_EASING = Easing.bezier(...SHEET_CURVE)

/** What floats over the transcript: its edge fades and the frosted jump-to-latest button. */
export function MobileNativeChatFloatingControls({
  showJumpToTail,
  onJumpToTail,
  canvasFades = false,
  bottomOffset
}: {
  showJumpToTail: boolean
  onJumpToTail: () => void
  /** A chat on the chat canvas; bot screens on other grounds draw none. */
  canvasFades?: boolean
  /** Clears the floating blurred composer and status capsules at the bottom edge. */
  bottomOffset?: number
  /** Height of the bottom edge fade sitting behind the floating glass stack. */
  bottomFadeHeight?: number
}): React.JSX.Element {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const reducedMotion = useReduceMotion()
  const hasFloatingHeader = (useContext(AlmaSessionWorkspaceContext)?.headerInset ?? 0) > 0
  const shown = useRef(new Animated.Value(showJumpToTail ? 1 : 0)).current
  // Stays mounted so a scroll that flips it mid-fade turns the fade around instead of popping.
  useEffect(() => {
    const animation = Animated.timing(shown, {
      toValue: showJumpToTail ? 1 : 0,
      duration: showJumpToTail ? 160 : 120,
      easing: JUMP_EASING,
      useNativeDriver: Platform.OS !== 'web'
    })
    animation.start()
    return () => animation.stop()
  }, [showJumpToTail, shown])
  const scale = reducedMotion ? 1 : shown.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] })
  return (
    <>
      {/* Subtle top feather when no floating session header owns the top edge; zero bottom white slab. */}
      {canvasFades && !hasFloatingHeader ? (
        <MobileEdgeFade edge="top" size={20} color={colors.chatCanvas} />
      ) : null}
      <View
        pointerEvents="box-none"
        style={[styles.floatingControls, bottomOffset !== undefined && { bottom: bottomOffset }]}
      >
        <Animated.View
          pointerEvents={showJumpToTail ? 'box-none' : 'none'}
          accessibilityElementsHidden={!showJumpToTail}
          importantForAccessibility={showJumpToTail ? 'auto' : 'no-hide-descendants'}
          style={{ opacity: shown, transform: [{ scale }] }}
        >
          <AlmaGlassSurface borderRadius={18} intensity={30} style={styles.fabGlass}>
            <Pressable
              accessibilityLabel={
                showJumpToTail
                  ? t('session.nativeChatFloatingControls.scrollToLatest', 'Scroll to latest')
                  : undefined
              }
              disabled={!showJumpToTail}
              focusable={showJumpToTail}
              style={({ pressed }) => [
                styles.fabPress,
                pressed && { opacity: feedback.pressedOpacity }
              ]}
              hitSlop={4}
              onPress={onJumpToTail}
            >
              <ArrowDown size={17} color={colors.textPrimary} strokeWidth={2.2} />
            </Pressable>
          </AlmaGlassSurface>
        </Animated.View>
      </View>
    </>
  )
}
