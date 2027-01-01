import { Check, ChevronDown, PencilRuler, Send } from 'lucide-react-native'
import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { SessionOptionDescriptor } from '../../../../../src/shared/native-chat/input/native-chat-session-options'
import { AlmaGlassSurface } from '../../../components/alma/AlmaGlassSurface'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { triggerSelection } from '../../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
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

/**
 * Floating split mode pill (`✈ Ship | ∨` / `✈ Plan | ∨`) sitting directly above the composer
 * aligned opposite the `↓` jump-to-tail button, matching Prototype Fig 9.
 */
export function AlmaChatFloatingModePill({
  sessionOptions
}: {
  sessionOptions?: MobileNativeChatSessionOptionPickersProps | null
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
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
  const isDefault = activeChoice.value === 'default'
  const shortLabel = isPlan
    ? t('alma.chat.modePlan', 'Plan')
    : isDefault
      ? t('alma.chat.modeShip', 'Ship')
      : mobileSessionOptionChoiceCopy(descriptor, activeChoice, t).label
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

  const toggleQuick = () => {
    if (disabled) {
      return
    }
    const hasPlan = choices.some((c) => c.value === 'plan')
    const hasDefault = choices.some((c) => c.value === 'default')
    if (hasPlan && hasDefault) {
      applyChoice(isPlan ? 'default' : 'plan')
    } else {
      triggerSelection()
      setMenuOpen(true)
    }
  }

  return (
    <View style={styles.row} pointerEvents="box-none">
      <AlmaGlassSurface borderRadius={radii.pill} intensity={30} style={styles.pillGlass}>
        <View style={styles.splitRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shortLabel}
            disabled={disabled}
            onPress={toggleQuick}
            style={({ pressed }) => [styles.primaryHalf, pressed && styles.pressed]}
          >
            {isPlan ? (
              <PencilRuler size={13.5} color={colors.accentBlue} strokeWidth={2.1} />
            ) : (
              <Send size={13} color={colors.textPrimary} strokeWidth={2.1} />
            )}
            <Text style={[styles.label, isPlan && styles.labelPlan]} numberOfLines={1}>
              {shortLabel}
            </Text>
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('alma.chat.switchMode', '切换交互模式')}
            disabled={disabled}
            onPress={() => {
              triggerSelection()
              setMenuOpen(true)
            }}
            style={({ pressed }) => [styles.chevronHalf, pressed && styles.pressed]}
          >
            <ChevronDown size={13.5} color={colors.textMuted} strokeWidth={2.2} />
          </Pressable>
        </View>
      </AlmaGlassSurface>

      {menuOpen ? (
        <Modal
          visible
          transparent
          animationType="fade"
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
            <View style={[styles.popover, { bottom: Math.max(insets.bottom, 12) + 158 }]}>
              {choices.map((choice, idx) => {
                const copy = mobileSessionOptionChoiceCopy(descriptor, choice, t)
                const selected = choice.value === currentValue
                return (
                  <Pressable
                    key={choice.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => applyChoice(choice.value)}
                    style={({ pressed }) => [
                      styles.menuRow,
                      idx > 0 && styles.menuRowDivider,
                      pressed && styles.menuRowPressed
                    ]}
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
                    {selected ? (
                      <Check size={16} color={colors.accentBlue} strokeWidth={2.3} />
                    ) : null}
                  </Pressable>
                )
              })}
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start'
  },
  pillGlass: {
    alignSelf: 'flex-start'
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36
  },
  primaryHalf: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: '100%',
    paddingLeft: 13,
    paddingRight: 10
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
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 16,
    backgroundColor: colors.separator
  },
  chevronHalf: {
    width: 32,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center'
  },
  pressed: {
    opacity: feedback.pressedOpacity
  },
  backdropRoot: {
    flex: 1
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.14)'
  },
  popover: {
    position: 'absolute',
    left: spacing.lg,
    width: 248,
    borderRadius: 18,
    backgroundColor: colors.bgBase,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  menuRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator
  },
  menuRowPressed: {
    backgroundColor: colors.bgRaised
  },
  menuCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  menuTitle: {
    fontSize: 14.5,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.textPrimary
  },
  menuSub: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted
  }
}))
