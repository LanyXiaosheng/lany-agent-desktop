import { Bot, Brain, Check, Plus, Settings, Users } from 'lucide-react-native'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import type { AlmaBotRow } from './use-alma-primary-bot'

type Props = {
  visible: boolean
  primaryBot: AlmaBotRow | null
  botRows: readonly AlmaBotRow[]
  groupRows: readonly Extract<HomeBotRow, { kind: 'group' }>[]
  onSelectBot: (row: AlmaBotRow) => void
  onOpenBot: (row: HomeBotRow) => void
  onNewBot?: () => void
  onOpenSettings: () => void
  onClose: () => void
}

/**
 * Real Alma 00:14 top-right anchored floating popover card for Personal Home `···`:
 * lightweight crisp surface floating below the top-right action circle.
 */
export function AlmaPersonalMorePopover({
  visible,
  primaryBot,
  botRows,
  groupRows,
  onSelectBot,
  onOpenBot,
  onNewBot,
  onOpenSettings,
  onClose
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const insets = useSafeAreaInsets()

  if (!visible) {
    return null
  }

  const run = (action: () => void) => () => {
    triggerSelection()
    onClose()
    action()
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel={t('common.close', '关闭')}
          onPress={onClose}
        />
        <View style={[styles.popover, { top: insets.top + 66 }]}>
          <ScrollView style={styles.scroll} bounces={false}>
            <View style={styles.section}>
              {primaryBot ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={run(() => onOpenBot(primaryBot))}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <Brain size={16} color={colors.textSecondary} strokeWidth={1.8} />
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {t('alma.personal.openBotSpaceShort', '记忆与完整空间')}
                  </Text>
                </Pressable>
              ) : null}
              {groupRows.slice(0, 3).map((group) => (
                <Pressable
                  key={group.key}
                  accessibilityRole="button"
                  onPress={run(() => onOpenBot(group))}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <Users size={16} color={colors.textSecondary} strokeWidth={1.8} />
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {`${t('bots.groups.groupPrefix', '群组')} · ${group.title}`}
                  </Text>
                </Pressable>
              ))}
              {onNewBot ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={run(onNewBot)}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <Plus size={16} color={colors.textSecondary} strokeWidth={2} />
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {t('bots.section.newBot', '新建智能体')}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={run(onOpenSettings)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Settings size={16} color={colors.textSecondary} strokeWidth={1.8} />
                <Text style={styles.rowLabel} numberOfLines={1}>
                  {t('common.settings', '设置')}
                </Text>
              </Pressable>
            </View>

            {botRows.length > 0 ? (
              <View style={[styles.section, styles.sectionDivider]}>
                <Text style={styles.sectionTitle}>
                  {t('alma.personal.switchCompanion', '切换个人助手')}
                </Text>
                {botRows.map((row) => {
                  const isCurrent = row.key === primaryBot?.key
                  return (
                    <Pressable
                      key={row.key}
                      accessibilityRole="button"
                      onPress={run(() => onSelectBot(row))}
                      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    >
                      <Bot
                        size={16}
                        color={isCurrent ? colors.textPrimary : colors.textSecondary}
                        strokeWidth={1.9}
                      />
                      <Text
                        style={[styles.rowLabel, isCurrent && styles.rowLabelActive]}
                        numberOfLines={1}
                      >
                        {row.title}
                      </Text>
                      {isCurrent ? (
                        <Check size={15} color={colors.accentBlue} strokeWidth={2.3} />
                      ) : null}
                    </Pressable>
                  )
                })}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1 },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.12)'
  },
  popover: {
    position: 'absolute',
    right: spacing.lg,
    width: 242,
    maxHeight: 380,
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
  scroll: { maxHeight: 368 },
  section: { paddingVertical: 2 },
  sectionDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    marginTop: 4,
    paddingTop: 6
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textMuted,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 4
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
    paddingHorizontal: 14
  },
  rowLabel: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '500',
    color: colors.textPrimary
  },
  rowLabelActive: {
    fontWeight: '600'
  },
  pressed: {
    opacity: feedback.pressedOpacity,
    backgroundColor: colors.bgRaised
  }
}))
