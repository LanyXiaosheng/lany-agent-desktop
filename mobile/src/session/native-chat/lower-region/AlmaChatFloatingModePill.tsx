import { Check, ChevronDown, PencilRuler, Zap } from 'lucide-react-native'
import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type {
  SessionOptionDescriptor,
  SessionOptionSelectChoice
} from '../../../../../src/shared/native-chat/input/native-chat-session-options'
import { AlmaGlassSurface } from '../../../components/alma/AlmaGlassSurface'
import { AlmaPopoverSurface } from '../../../components/alma/AlmaPopoverSurface'
import type { Translate } from '../../../i18n/mobile-i18n'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { triggerSelection } from '../../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColorScheme, useMobileColors } from '../../../theme/use-mobile-color-scheme'
import type { MobileNativeChatSessionOptionPickersProps } from '../input/session-options/MobileNativeChatSessionOptionPickers'
import { mobileSessionOptionChoiceCopy } from '../input/session-options/mobile-native-chat-session-option-labels'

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
 * Floating localized interaction-mode pill (`⚡ 执行 ∨` / `📐 规划 ∨`) sitting above the composer.
 * Tapping opens a frosted popover with plain-language explanations for each mode.
 */
export function AlmaChatFloatingModePill({
  sessionOptions
}: {
  sessionOptions?: MobileNativeChatSessionOptionPickersProps | null
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const isDark = useMobileColorScheme() === 'dark'
  const t = useMobileTranslation()
  const insets = useSafeAreaInsets()
  const [menuOpen, setMenuOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const controller = sessionOptions?.controller
  const descriptor = resolveModeDescriptor(controller?.snapshot)
  if (!controller || !descriptor || descriptor.kind.type !== 'select') {
    return null
  }

  const { choices, currentValue } = descriptor.kind
  if (choices.length < 2) {
    return null
  }

  const activeChoice = choices.find((c) => c.value === currentValue) ?? choices[0]!
  const isPlan = activeChoice.value === 'plan'
  const activeCopy = localizedModeCopy(descriptor, activeChoice, t)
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

  const planPillTint = isPlan
    ? {
        borderColor: isDark ? 'rgba(96, 165, 250, 0.34)' : 'rgba(37, 99, 235, 0.24)'
      }
    : undefined

  return (
    <View style={styles.row} pointerEvents="box-none">
      <AlmaGlassSurface
        borderRadius={radii.pill}
        intensity={30}
        style={[styles.pillGlass, planPillTint]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('alma.chat.switchMode', '切换交互模式')}：${activeCopy.label}`}
          disabled={disabled}
          onPress={() => {
            triggerSelection()
            setMenuOpen(true)
          }}
          style={({ pressed }) => [
            styles.pillButton,
            isPlan && styles.pillButtonPlan,
            pressed && styles.pressed
          ]}
        >
          <View style={styles.pillIconSlot}>
            {isPlan ? (
              <PencilRuler size={13.5} color={colors.accentBlue} strokeWidth={1.9} />
            ) : (
              <Zap size={13.5} color={colors.textPrimary} strokeWidth={1.9} />
            )}
          </View>
          <Text style={[styles.label, isPlan && styles.labelPlan]} numberOfLines={1}>
            {activeCopy.label}
          </Text>
          <View style={styles.pillChevronSlot}>
            <ChevronDown
              size={13}
              color={isPlan ? colors.accentBlue : colors.textMuted}
              strokeWidth={2}
            />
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
                const choiceIsPlan = choice.value === 'plan'
                const iconColor = choiceIsPlan
                  ? colors.accentBlue
                  : selected
                    ? colors.textPrimary
                    : colors.textSecondary
                return (
                  <Pressable
                    key={choice.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => applyChoice(choice.value)}
                    style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
                  >
                    <View style={[styles.menuIconBadge, choiceIsPlan && styles.menuIconBadgePlan]}>
                      {choiceIsPlan ? (
                        <PencilRuler size={14.5} color={iconColor} strokeWidth={1.9} />
                      ) : (
                        <Zap size={14.5} color={iconColor} strokeWidth={1.9} />
                      )}
                    </View>
                    <View style={styles.menuCopy}>
                      <Text
                        style={[styles.menuTitle, selected && styles.menuTitleSelected]}
                        numberOfLines={1}
                      >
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
                        <Check
                          size={16}
                          color={choiceIsPlan ? colors.accentBlue : colors.textPrimary}
                          strokeWidth={2.1}
                        />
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

const stylesSheet = themedStyleSheet((colors, scheme) => {
  const isDark = scheme === 'dark'
  return {
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start'
    },
    pillGlass: {
      alignSelf: 'flex-start'
    },
    pillButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      height: 34,
      paddingLeft: 12,
      paddingRight: 10
    },
    pillButtonPlan: {
      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.14)' : 'rgba(37, 99, 235, 0.07)'
    },
    pillIconSlot: {
      width: 15,
      height: 15,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center'
    },
    pillChevronSlot: {
      width: 14,
      height: 14,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center'
    },
    label: {
      fontSize: 13.5,
      lineHeight: 18,
      fontWeight: '600',
      color: colors.textPrimary
    },
    labelPlan: {
      color: colors.accentBlue
    },
    pressed: {
      opacity: feedback.pressedOpacity
    },
    backdropRoot: {
      flex: 1
    },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'transparent'
    },
    popover: {
      position: 'absolute',
      left: spacing.lg,
      width: 268
    },
    menuSectionTitle: {
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '500',
      color: colors.textMuted,
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 6
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      minHeight: 54,
      paddingHorizontal: 14,
      paddingVertical: 9
    },
    menuRowPressed: {
      backgroundColor: colors.bgRaised
    },
    menuIconBadge: {
      width: 30,
      height: 30,
      borderRadius: 10,
      backgroundColor: colors.bgRaised,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0
    },
    menuIconBadgePlan: {
      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(37, 99, 235, 0.09)'
    },
    menuCopy: {
      flex: 1,
      minWidth: 0,
      gap: 2
    },
    menuTitle: {
      fontSize: 15,
      lineHeight: 20,
      fontWeight: '500',
      color: colors.textPrimary
    },
    menuTitleSelected: {
      fontWeight: '600'
    },
    menuSub: {
      fontSize: 12.5,
      lineHeight: 16,
      color: colors.textMuted
    },
    checkSlot: {
      width: 18,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center'
    }
  }
})
