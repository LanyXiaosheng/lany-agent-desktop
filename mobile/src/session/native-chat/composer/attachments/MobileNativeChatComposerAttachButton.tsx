import { useRef, useState } from 'react'
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native'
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
import { AlmaPopoverSurface } from '../../../../components/alma/AlmaPopoverSurface'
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
 * Refined borderless composer leading controls aligned with Reference Figs 7 & 8:
 * - `+` opens luminous Attachments popover (zero screen dimming, 24dp hairline card, thin 1.65 icons)
 * - `···` opens luminous Session Actions popover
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
          <Plus size={19} color={colors.textPrimary} strokeWidth={1.75} />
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
          <Ellipsis size={18} color={colors.textSecondary} strokeWidth={1.75} />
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
      <Icon size={18} color={colors.textSecondary} strokeWidth={1.65} />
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
  const planLabel = t('session.nativeChatAttachActions.plan', '先做计划')

  if (!kind) {
    return null
  }

  return (
    <Modal
      visible
      transparent
      animationType="none"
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
        <AlmaPopoverSurface
          origin="bottom"
          style={[
            styles.popover,
            {
              bottom: Math.max(insets.bottom, 12) + 114,
              left: kind === 'more' ? spacing.lg + 30 : spacing.lg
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
              {onPhotos || onFiles ? <View style={styles.insetDivider} /> : null}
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
                  label={t('session.nativeChatAttachActions.skills', '技能')}
                  value={sheet.skillCount > 0 ? String(sheet.skillCount) : undefined}
                  onPress={closeThen(() => sheet.openSlashMenu('skill'))}
                />
                <PopoverRow
                  icon={Terminal}
                  label={t('session.nativeChatAttachActions.commands', '命令')}
                  onPress={closeThen(() => sheet.openSlashMenu('command'))}
                />
                {onGoal ? (
                  <PopoverRow
                    icon={Goal}
                    label={t('session.nativeChatAttachActions.goal', '目标或循环…')}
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

              {plan ? (
                <>
                  <View style={styles.insetDivider} />
                  <View style={styles.section}>
                    <View style={styles.row}>
                      <PencilRuler size={18} color={colors.textSecondary} strokeWidth={1.65} />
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
                  </View>
                </>
              ) : null}
            </>
          )}
        </AlmaPopoverSurface>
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
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent'
  },
  popover: {
    position: 'absolute',
    width: 240
  },
  section: {
    paddingVertical: 2
  },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
    marginVertical: 6,
    backgroundColor: colors.separator
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    minHeight: 46,
    paddingHorizontal: 18
  },
  rowLabel: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '400',
    color: colors.textPrimary
  },
  rowValue: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textMuted,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  pressed: {
    opacity: feedback.pressedOpacity,
    backgroundColor: colors.bgRaised
  }
}))
