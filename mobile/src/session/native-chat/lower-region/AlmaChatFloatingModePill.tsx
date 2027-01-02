import { BlurView } from 'expo-blur'
import { Check, ChevronDown, PencilRuler, Zap } from 'lucide-react-native'
import { useContext, useEffect, useRef, useState } from 'react'
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle
} from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type {
  SessionOptionDescriptor,
  SessionOptionSelectChoice
} from '../../../../../src/shared/native-chat/input/native-chat-session-options'
import { AlmaBlurTargetContext } from '../../../components/alma/AlmaBlurTargetContext'
import { AlmaGlassSurface } from '../../../components/alma/AlmaGlassSurface'
import { AlmaPopoverSurface } from '../../../components/alma/AlmaPopoverSurface'
import type { Translate } from '../../../i18n/mobile-i18n'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { useReduceMotion } from '../../../platform/accessibility/use-reduced-motion'
import { triggerSelection } from '../../../platform/haptics/haptics'
import { radii } from '../../../theme/mobile-theme'
import { useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColorScheme, useMobileColors } from '../../../theme/use-mobile-color-scheme'
import type { MobileNativeChatSessionOptionPickersProps } from '../input/session-options/MobileNativeChatSessionOptionPickers'
import { mobileSessionOptionChoiceCopy } from '../input/session-options/mobile-native-chat-session-option-labels'
import {
  almaChatFloatingModePillStylesSheet as stylesSheet,
  MODE_TRACK_PADDING,
  WEB_MODE_SLIDE_TRANSITION,
  WEB_MODE_STRETCH_IN,
  WEB_MODE_STRETCH_OUT,
  WEB_MODE_THUMB_DARK,
  WEB_MODE_THUMB_LIGHT,
  WEB_MODE_TRACK_DARK,
  WEB_MODE_TRACK_LIGHT
} from './alma-chat-floating-mode-pill-styles'

const THUMB_SPRING = { damping: 13.5, stiffness: 255, mass: 0.68 } as const
const WEB_STRETCH_MS = 130

function resolveModeDescriptor(
  snapshot: readonly SessionOptionDescriptor[] | undefined
): SessionOptionDescriptor | null {
  if (!snapshot) {
    return null
  }
  const interaction = snapshot.find(
    (entry) => entry.id === 'interactionMode' && entry.kind.type === 'select'
  )
  if (interaction) {
    return interaction
  }
  return (
    snapshot.find(
      (entry) =>
        entry.category === 'mode' && entry.kind.type === 'select' && entry.kind.choices.length > 1
    ) ?? null
  )
}

export function hasFloatingModeOption(
  sessionOptions?: MobileNativeChatSessionOptionPickersProps | null
): boolean {
  const descriptor = resolveModeDescriptor(sessionOptions?.controller.snapshot)
  return Boolean(
    descriptor && descriptor.kind.type === 'select' && descriptor.kind.choices.length >= 2
  )
}

function localizedModeCopy(
  descriptor: SessionOptionDescriptor,
  choice: SessionOptionSelectChoice,
  t: Translate
): { label: string; description?: string } {
  if (descriptor.id === 'interactionMode') {
    if (choice.value === 'default') {
      return {
        label: t('alma.chat.modeBuild', '执行'),
        description: t('alma.chat.modeBuildDesc', '直接修改代码并运行命令')
      }
    }
    if (choice.value === 'plan') {
      return {
        label: t('alma.chat.modePlan', '规划'),
        description: t('alma.chat.modePlanDesc', '只分析并输出方案，不改动文件')
      }
    }
  }
  return mobileSessionOptionChoiceCopy(descriptor, choice, t)
}

/**
 * Floating interaction-mode control above the composer:
 * - 2-mode sessions (Build/Plan): instant 1-tap Porcelain Liquid Glass mini toggle `[ ⚡ 执行 | 📐 规划 ]`
 *   with magnetic water-drop thumb motion and zero modal friction.
 * - 3+ mode sessions: compact glass pill with popover picker fallback.
 */
export function AlmaChatFloatingModePill({
  sessionOptions
}: {
  sessionOptions?: MobileNativeChatSessionOptionPickersProps | null
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const isDark = useMobileColorScheme() === 'dark'
  const blurTarget = useContext(AlmaBlurTargetContext)
  const reducedMotion = useReduceMotion()
  const t = useMobileTranslation()
  const insets = useSafeAreaInsets()
  const [menuOpen, setMenuOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [trackWidth, setTrackWidth] = useState(0)
  const [webStretching, setWebStretching] = useState(false)

  const controller = sessionOptions?.controller
  const descriptor = resolveModeDescriptor(controller?.snapshot)
  const choices = descriptor?.kind.type === 'select' ? descriptor.kind.choices : null
  const currentValue = descriptor?.kind.type === 'select' ? descriptor.kind.currentValue : ''
  const activeIndex = choices
    ? Math.max(
        0,
        choices.findIndex((c) => c.value === currentValue)
      )
    : 0
  const prevIndexRef = useRef(activeIndex)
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

  const segmentWidth = Math.max(0, (trackWidth - MODE_TRACK_PADDING * 2) / 2)
  const nativeThumbStyle = useAnimatedStyle(() => {
    const raw = indexProgress.value
    const clamped = Math.max(-0.08, Math.min(1.08, raw))
    if (reducedMotion) {
      return { transform: [{ translateX: Math.max(0, Math.min(1, raw)) * segmentWidth }] }
    }
    const over = raw < 0 ? -raw : raw > 1 ? raw - 1 : 0
    let scaleX = 1
    let scaleY = 1
    if (over > 0) {
      const squish = Math.min(over, 0.12) * 0.5
      scaleX = 1 - squish
      scaleY = 1 + squish * 0.55
    } else {
      const travel = Math.abs(clamped - Math.round(clamped))
      const stretch = Math.sin(Math.min(travel, 0.5) * Math.PI)
      scaleX = 1 + stretch * 0.16
      scaleY = 1 - stretch * 0.11
    }
    return { transform: [{ translateX: clamped * segmentWidth }, { scaleX }, { scaleY }] }
  }, [indexProgress, reducedMotion, segmentWidth])

  if (!controller || !descriptor || !choices || choices.length < 2) {
    return null
  }

  const activeChoice = choices[activeIndex] ?? choices[0]!
  const isPlan = activeChoice.value === 'plan'
  const disabled = !descriptor.settable || pending || controller.pendingId !== null

  const applyChoice = (value: string) => {
    if (disabled || value === currentValue) {
      setMenuOpen(false)
      return
    }
    triggerSelection()
    setPending(true)
    setMenuOpen(false)
    void controller.setOption(descriptor.id, value).finally(() => setPending(false))
  }

  if (choices.length === 2) {
    const handleTrackLayout = (event: LayoutChangeEvent) => {
      const next = Math.round(event.nativeEvent.layout.width)
      if (next > 0 && next !== trackWidth) {
        setTrackWidth(next)
        indexProgress.value = activeIndex
      }
    }
    const webSlideStyle: ViewStyle | undefined =
      Platform.OS === 'web'
        ? ({
            width: segmentWidth,
            transform: [{ translateX: activeIndex * segmentWidth }],
            ...(reducedMotion ? {} : WEB_MODE_SLIDE_TRANSITION)
          } as unknown as ViewStyle)
        : undefined
    const webDropletStyle: ViewStyle | undefined =
      Platform.OS === 'web'
        ? ({
            transform:
              webStretching && !reducedMotion
                ? [{ scaleX: 1.16 }, { scaleY: 0.88 }]
                : [{ scaleX: 1 }, { scaleY: 1 }],
            ...(reducedMotion ? {} : webStretching ? WEB_MODE_STRETCH_IN : WEB_MODE_STRETCH_OUT)
          } as unknown as ViewStyle)
        : undefined

    return (
      <View style={styles.row} pointerEvents="box-none">
        <View
          accessibilityRole="tablist"
          accessibilityLabel={t('alma.chat.switchMode', '切换交互模式')}
          onLayout={handleTrackLayout}
          style={[
            styles.toggleTrack,
            blurTarget && Platform.OS === 'android' && styles.toggleTrackOverBlur,
            Platform.OS === 'web' && (isDark ? WEB_MODE_TRACK_DARK : WEB_MODE_TRACK_LIGHT)
          ]}
        >
          {Platform.OS === 'ios' ? (
            <BlurView
              pointerEvents="none"
              intensity={42}
              tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
              style={StyleSheet.absoluteFill}
            />
          ) : Platform.OS === 'android' && blurTarget ? (
            <BlurView
              pointerEvents="none"
              blurTarget={blurTarget}
              blurMethod="dimezisBlurViewSdk31Plus"
              blurReductionFactor={3}
              intensity={64}
              tint={isDark ? 'systemUltraThinMaterialDark' : 'default'}
              style={[StyleSheet.absoluteFill, { borderRadius: radii.pill }]}
            />
          ) : null}

          {segmentWidth > 0 ? (
            Platform.OS === 'web' ? (
              <View pointerEvents="none" style={[styles.thumbSlot, webSlideStyle]}>
                <View
                  style={[
                    styles.thumbBody,
                    isPlan && styles.thumbBodyPlan,
                    isDark ? WEB_MODE_THUMB_DARK : WEB_MODE_THUMB_LIGHT,
                    webDropletStyle
                  ]}
                />
              </View>
            ) : (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.thumbSlot,
                  styles.thumbBody,
                  isPlan && styles.thumbBodyPlan,
                  Platform.OS === 'ios' && styles.thumbIosShadow,
                  { width: segmentWidth },
                  nativeThumbStyle
                ]}
              />
            )
          ) : null}

          {choices.map((choice) => {
            const selected = choice.value === currentValue
            const choiceIsPlan = choice.value === 'plan'
            const copy = localizedModeCopy(descriptor, choice, t)
            const iconColor = selected
              ? choiceIsPlan
                ? colors.accentBlue
                : colors.textPrimary
              : colors.textMuted
            return (
              <Pressable
                key={choice.value}
                accessibilityRole="tab"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={copy.label}
                disabled={disabled}
                onPress={() => applyChoice(choice.value)}
                style={({ pressed }) => [
                  styles.toggleSegment,
                  pressed && !selected && styles.toggleSegmentPressed
                ]}
              >
                <View style={styles.pillIconSlot}>
                  {choiceIsPlan ? (
                    <PencilRuler size={12.5} color={iconColor} strokeWidth={2} />
                  ) : (
                    <Zap size={12.5} color={iconColor} strokeWidth={2} />
                  )}
                </View>
                <Text
                  style={[
                    styles.toggleLabel,
                    selected && (choiceIsPlan ? styles.toggleLabelPlan : styles.toggleLabelActive)
                  ]}
                  numberOfLines={1}
                >
                  {copy.label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    )
  }

  const activeCopy = localizedModeCopy(descriptor, activeChoice, t)
  return (
    <View style={styles.row} pointerEvents="box-none">
      <AlmaGlassSurface borderRadius={radii.pill} intensity={30} style={styles.pillGlass}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('alma.chat.switchMode', '切换交互模式')}：${activeCopy.label}`}
          disabled={disabled}
          onPress={() => {
            triggerSelection()
            setMenuOpen(true)
          }}
          style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
        >
          <View style={styles.pillIconSlot}>
            {isPlan ? (
              <PencilRuler size={13.5} color={colors.accentBlue} strokeWidth={1.9} />
            ) : (
              <Zap size={13.5} color={colors.textPrimary} strokeWidth={1.9} />
            )}
          </View>
          <Text style={[styles.label, isPlan && styles.toggleLabelPlan]} numberOfLines={1}>
            {activeCopy.label}
          </Text>
          <View style={styles.pillChevronSlot}>
            <ChevronDown size={13} color={colors.textMuted} strokeWidth={2} />
          </View>
        </Pressable>
      </AlmaGlassSurface>

      {menuOpen ? (
        <Modal
          visible
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={() => setMenuOpen(false)}
        >
          <View style={styles.backdropRoot}>
            <Pressable
              style={styles.backdrop}
              accessibilityRole="button"
              accessibilityLabel={t('common.close', '关闭')}
              onPress={() => setMenuOpen(false)}
            />
            <AlmaPopoverSurface
              origin="bottom"
              style={[styles.popover, { bottom: Math.max(insets.bottom, 12) + 154 }]}
            >
              <Text style={styles.menuSectionTitle}>{t('alma.chat.modeSection', '交互模式')}</Text>
              {choices.map((choice) => {
                const copy = localizedModeCopy(descriptor, choice, t)
                const selected = choice.value === currentValue
                return (
                  <Pressable
                    key={choice.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => applyChoice(choice.value)}
                    style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
                  >
                    <View style={styles.menuCopy}>
                      <Text style={styles.menuTitle} numberOfLines={1}>
                        {copy.label}
                      </Text>
                      {copy.description ? (
                        <Text style={styles.menuSub} numberOfLines={2}>
                          {copy.description}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.checkSlot}>
                      {selected ? (
                        <Check size={16} color={colors.textPrimary} strokeWidth={2.1} />
                      ) : null}
                    </View>
                  </Pressable>
                )
              })}
            </AlmaPopoverSurface>
          </View>
        </Modal>
      ) : null}
    </View>
  )
}
