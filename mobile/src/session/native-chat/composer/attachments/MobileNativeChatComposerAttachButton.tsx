import { useRef, useState } from 'react'
import { ActivityIndicator, Keyboard, Modal, Platform, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  AtSign,
  Goal,
  Image,
  Package,
  Paperclip,
  PencilRuler,
  Plus,
  Terminal
} from 'lucide-react-native'
import { feedback, radii, spacing } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { MobileSwitch } from '../../../../components/controls/MobileSwitch'
import {
  COMPOSER_CONTROL_HIT_SLOP,
  composerInputStylesSheet as inputStylesSheet
} from '../../../../components/composer-input/composer-input-styles'

/** Plan mode as the + popover's switch; absent where the chat has none. */
export type MobileNativeChatPlanSwitch = {
  on: boolean
  disabled: boolean
  set: (on: boolean) => Promise<unknown>
}

type AddSheet = {
  openFileMenu: () => void
  openSlashMenu: (kind: 'skill' | 'command') => void
  skillCount: number
}

/** The composer's + button: lightweight floating popover in a structured chat, else photo library. */
export function MobileNativeChatComposerAttachButton({
  onAttachImage,
  onAttachFiles,
  structured,
  isAttaching,
  disabled,
  menu,
  plan,
  onGoal
}: {
  onAttachImage: (() => void) | undefined
  onAttachFiles: (() => void) | undefined
  structured: boolean
  isAttaching: boolean
  disabled: boolean
  menu?: AddSheet
  plan?: MobileNativeChatPlanSwitch
  onGoal?: (() => void) | undefined
}): React.JSX.Element | null {
  const inputStyles = useThemedStyles(inputStylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [attachOpen, setAttachOpen] = useState(false)
  const sheet = structured ? menu : undefined
  const open = sheet ? () => setAttachOpen(true) : onAttachImage
  if (!open) {
    return null
  }
  const attachPress = () => {
    Keyboard.dismiss()
    open()
  }
  return (
    <>
      <Pressable
        accessibilityLabel={
          sheet
            ? t('chat.composer.addToMessage', 'Add to message')
            : t('chat.composer.attachImage', 'Attach image')
        }
        style={({ pressed }) => [inputStyles.controlButton, pressed && inputStyles.pressed]}
        onPress={attachPress}
        disabled={isAttaching || disabled}
        hitSlop={COMPOSER_CONTROL_HIT_SLOP}
      >
        {isAttaching ? (
          <ActivityIndicator size="small" color={colors.textSecondary} />
        ) : (
          <Plus size={19} color={colors.textPrimary} strokeWidth={2} />
        )}
      </Pressable>
      {sheet ? (
        <AddToMessagePopover
          visible={attachOpen}
          onClose={() => setAttachOpen(false)}
          sheet={sheet}
          onPhotos={onAttachImage}
          onFiles={onAttachFiles}
          plan={plan}
          onGoal={onGoal}
        />
      ) : null}
    </>
  )
}

function PopoverRow({
  icon: Icon,
  label,
  value,
  onPress
}: {
  icon: typeof Image
  label: string
  value?: string
  onPress: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Icon size={17} color={colors.textSecondary} strokeWidth={1.8} />
      <Text style={styles.rowLabel} numberOfLines={1}>
        {label}
      </Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
    </Pressable>
  )
}

function AddToMessagePopover({
  visible,
  onClose,
  sheet,
  onPhotos,
  onFiles,
  plan,
  onGoal
}: {
  visible: boolean
  onClose: () => void
  sheet: AddSheet
  onPhotos: (() => void) | undefined
  onFiles: (() => void) | undefined
  plan: MobileNativeChatPlanSwitch | undefined
  onGoal: (() => void) | undefined
}): React.JSX.Element | null {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const insets = useSafeAreaInsets()
  const [planPending, setPlanPending] = useState<boolean | null>(null)
  const afterCloseRef = useRef<(() => void) | null>(null)

  const flushAfterClose = () => {
    const run = afterCloseRef.current
    afterCloseRef.current = null
    run?.()
  }

  const closeThen = (action: () => void) => () => {
    afterCloseRef.current = action
    onClose()
    if (Platform.OS !== 'ios') {
      setTimeout(flushAfterClose, 60)
    }
  }

  const planOn = planPending ?? plan?.on === true
  const setPlan = (on: boolean) => {
    if (!plan || planPending !== null) {
      return
    }
    setPlanPending(on)
    void plan.set(on).finally(() => setPlanPending(null))
  }
  const planLabel = t('session.nativeChatAttachActions.plan', 'Plan first')

  if (!visible) {
    return null
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      onDismiss={flushAfterClose}
    >
      <View style={styles.backdropRoot}>
        <Pressable
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel={t('common.close', '关闭')}
          onPress={onClose}
        />
        <View style={[styles.popover, { bottom: Math.max(insets.bottom, 12) + 116 }]}>
          {onPhotos || onFiles ? (
            <View style={styles.section}>
              {onPhotos ? (
                <PopoverRow
                  icon={Image}
                  label={t('session.nativeChatAttachActions.photos', 'Photos')}
                  onPress={closeThen(onPhotos)}
                />
              ) : null}
              {onFiles ? (
                <PopoverRow
                  icon={Paperclip}
                  label={t('session.nativeChatAttachActions.files', 'Files')}
                  onPress={closeThen(onFiles)}
                />
              ) : null}
            </View>
          ) : null}

          <View style={[styles.section, (onPhotos || onFiles) && styles.sectionDivider]}>
            <PopoverRow
              icon={AtSign}
              label={t('session.nativeChatAttachActions.workspaceFile', 'Workspace file')}
              onPress={closeThen(sheet.openFileMenu)}
            />
            <PopoverRow
              icon={Package}
              label={t('session.nativeChatAttachActions.skills', 'Skills')}
              value={sheet.skillCount > 0 ? String(sheet.skillCount) : undefined}
              onPress={closeThen(() => sheet.openSlashMenu('skill'))}
            />
            <PopoverRow
              icon={Terminal}
              label={t('session.nativeChatAttachActions.commands', 'Commands')}
              onPress={closeThen(() => sheet.openSlashMenu('command'))}
            />
          </View>

          {plan || onGoal ? (
            <View style={[styles.section, styles.sectionDivider]}>
              {plan ? (
                <View style={styles.row}>
                  <PencilRuler size={17} color={colors.textSecondary} strokeWidth={1.8} />
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {planLabel}
                  </Text>
                  <MobileSwitch
                    value={planOn}
                    disabled={plan.disabled || planPending !== null}
                    accessibilityLabel={planLabel}
                    onValueChange={setPlan}
                  />
                </View>
              ) : null}
              {onGoal ? (
                <PopoverRow
                  icon={Goal}
                  label={t('session.nativeChatAttachActions.goal', 'Set a goal')}
                  onPress={closeThen(onGoal)}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  backdropRoot: {
    flex: 1
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.14)'
  },
  popover: {
    position: 'absolute',
    left: spacing.lg,
    width: 236,
    borderRadius: 20,
    backgroundColor: colors.bgBase,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10
  },
  section: {
    paddingVertical: 2
  },
  sectionDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    marginTop: 4,
    paddingTop: 6
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 42,
    paddingHorizontal: 14
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
    color: colors.textPrimary
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textMuted,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  pressed: {
    opacity: feedback.pressedOpacity,
    backgroundColor: colors.bgRaised
  }
}))
