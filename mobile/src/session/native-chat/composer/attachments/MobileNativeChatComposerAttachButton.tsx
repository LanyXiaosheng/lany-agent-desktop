import { useRef, useState } from 'react'
import { ActivityIndicator, Keyboard, Modal, Platform, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  AtSign,
  Ellipsis,
  Goal,
  Image,
  Minimize2,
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
import { COMPOSER_CONTROL_HIT_SLOP } from '../../../../components/composer-input/composer-input-styles'

/** Plan mode as the quick-actions popover's switch; absent where the chat has none. */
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

type PopoverKind = 'attach' | 'more' | null

/**
 * Clean borderless composer leading controls matching Prototype Fig 9:
 * - `+` opens the lightweight Attachments popover (Photos / Files / Workspace file)
 * - `···` opens the lightweight Session Actions popover (Skills / Commands / Plan / Goal / Compact)
 */
export function MobileNativeChatComposerAttachButton({
  onAttachImage,
  onAttachFiles,
  structured,
  isAttaching,
  disabled,
  menu,
  plan,
  onGoal,
  onCompact
}: {
  onAttachImage: (() => void) | undefined
  onAttachFiles: (() => void) | undefined
  structured: boolean
  isAttaching: boolean
  disabled: boolean
  menu?: AddSheet
  plan?: MobileNativeChatPlanSwitch
  onGoal?: (() => void) | undefined
  onCompact?: (() => void) | undefined
}): React.JSX.Element | null {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [openPopover, setOpenPopover] = useState<PopoverKind>(null)
  const sheet = structured ? menu : undefined
  const canAttach = Boolean(sheet || onAttachImage)
  if (!canAttach) {
    return null
  }

  const pressAttach = () => {
    Keyboard.dismiss()
    if (sheet) {
      setOpenPopover('attach')
    } else {
      onAttachImage?.()
    }
  }

  const pressMore = () => {
    Keyboard.dismiss()
    setOpenPopover('more')
  }

  return (
    <View style={styles.triggerRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          sheet
            ? t('chat.composer.addToMessage', 'Add to message')
            : t('chat.composer.attachImage', 'Attach image')
        }
        style={({ pressed }) => [styles.ghostBtn, pressed && styles.triggerPressed]}
        onPress={pressAttach}
        disabled={isAttaching || disabled}
        hitSlop={COMPOSER_CONTROL_HIT_SLOP}
      >
        {isAttaching ? (
          <ActivityIndicator size="small" color={colors.textSecondary} />
        ) : (
          <Plus size={19} color={colors.textPrimary} strokeWidth={2.1} />
        )}
      </Pressable>

      {sheet ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.composer.moreActions', 'More chat actions')}
          style={({ pressed }) => [styles.ghostBtn, pressed && styles.triggerPressed]}
          onPress={pressMore}
          disabled={disabled}
          hitSlop={COMPOSER_CONTROL_HIT_SLOP}
        >
          <Ellipsis size={18} color={colors.textSecondary} strokeWidth={2.1} />
        </Pressable>
      ) : null}

      {sheet ? (
        <ComposerLeadingPopover
          kind={openPopover}
          onClose={() => setOpenPopover(null)}
          sheet={sheet}
          onPhotos={onAttachImage}
          onFiles={onAttachFiles}
          plan={plan}
          onGoal={onGoal}
          onCompact={onCompact}
        />
      ) : null}
    </View>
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

function ComposerLeadingPopover({
  kind,
  onClose,
  sheet,
  onPhotos,
  onFiles,
  plan,
  onGoal,
  onCompact
}: {
  kind: PopoverKind
  onClose: () => void
  sheet: AddSheet
  onPhotos: (() => void) | undefined
  onFiles: (() => void) | undefined
  plan: MobileNativeChatPlanSwitch | undefined
  onGoal: (() => void) | undefined
  onCompact: (() => void) | undefined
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

  if (!kind) {
    return null
  }

  return (
    <Modal
      visible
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
        <View
          style={[
            styles.popover,
            {
              bottom: Math.max(insets.bottom, 12) + 112,
              left: kind === 'more' ? spacing.lg + 34 : spacing.lg
            }
          ]}
        >
          {kind === 'attach' ? (
            <View style={styles.section}>
              {onPhotos ? (
                <PopoverRow
                  icon={Image}
                  label={t('session.nativeChatAttachActions.photos', '照片和视频')}
                  onPress={closeThen(onPhotos)}
                />
              ) : null}
              {onFiles ? (
                <PopoverRow
                  icon={Paperclip}
                  label={t('session.nativeChatAttachActions.files', '选择文件')}
                  onPress={closeThen(onFiles)}
                />
              ) : null}
              <PopoverRow
                icon={AtSign}
                label={t('session.nativeChatAttachActions.workspaceFile', '引用工作区文件')}
                onPress={closeThen(sheet.openFileMenu)}
              />
            </View>
          ) : (
            <>
              <View style={styles.section}>
                <PopoverRow
                  icon={Package}
                  label={t('session.nativeChatAttachActions.skills', '技能 / Skills')}
                  value={sheet.skillCount > 0 ? String(sheet.skillCount) : undefined}
                  onPress={closeThen(() => sheet.openSlashMenu('skill'))}
                />
                <PopoverRow
                  icon={Terminal}
                  label={t('session.nativeChatAttachActions.commands', '斜杠命令')}
                  onPress={closeThen(() => sheet.openSlashMenu('command'))}
                />
              </View>

              {plan || onGoal || onCompact ? (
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
                      label={t('session.nativeChatAttachActions.goal', '设定目标')}
                      onPress={closeThen(onGoal)}
                    />
                  ) : null}
                  {onCompact ? (
                    <PopoverRow
                      icon={Minimize2}
                      label={t('chat.contextUsage.compact', '压缩上下文')}
                      onPress={closeThen(onCompact)}
                    />
                  ) : null}
                </View>
              ) : null}
            </>
          )}
        </View>
      </View>
    </Modal>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  triggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2
  },
  ghostBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent'
  },
  triggerPressed: {
    opacity: feedback.pressedOpacity,
    backgroundColor: colors.translucentFill
  },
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
    width: 224,
    borderRadius: 20,
    backgroundColor: colors.bgBase,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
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
