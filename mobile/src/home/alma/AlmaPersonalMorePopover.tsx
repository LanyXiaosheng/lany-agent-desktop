import { Bot, Brain, Check, Folder, Plus, Settings, Users } from 'lucide-react-native'
import { Fragment, useMemo } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BotSidebarFolder } from '../../../../src/shared/bots/bot-sidebar-view'
import { AlmaPopoverSurface } from '../../components/alma/AlmaPopoverSurface'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { partitionRowsByBotFolders } from './alma-bot-folders'
import type { AlmaBotRow } from './use-alma-primary-bot'

const EMPTY_FOLDERS: readonly BotSidebarFolder[] = []

type Props = {
  visible: boolean
  primaryBot: AlmaBotRow | null
  botRows: readonly AlmaBotRow[]
  botFolders?: readonly BotSidebarFolder[]
  groupRows: readonly Extract<HomeBotRow, { kind: 'group' }>[]
  onSelectBot: (row: AlmaBotRow) => void
  onOpenBot: (row: HomeBotRow) => void
  onNewBot?: () => void
  onOpenSettings: () => void
  onClose: () => void
}

/**
 * Luminous top-right anchored popover for Personal Home `···` (Reference Figs 7 & 8):
 * transparent backdrop (zero dimming), 24dp hairline frosted surface, thin 1.65 stroke icons.
 */
export function AlmaPersonalMorePopover({
  visible,
  primaryBot,
  botRows,
  botFolders = EMPTY_FOLDERS,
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
  const partitionedBots = useMemo(
    () => partitionRowsByBotFolders(botRows, botFolders),
    [botRows, botFolders]
  )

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
      animationType="none"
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
        <AlmaPopoverSurface origin="top" style={[styles.popover, { top: insets.top + 60 }]}>
          <ScrollView style={styles.scroll} bounces={false} showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              {primaryBot ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={run(() => onOpenBot(primaryBot))}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <Brain size={17} color={colors.textSecondary} strokeWidth={1.65} />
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
                  <Users size={17} color={colors.textSecondary} strokeWidth={1.65} />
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
                  <Plus size={17} color={colors.textSecondary} strokeWidth={1.7} />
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
                <Settings size={17} color={colors.textSecondary} strokeWidth={1.65} />
                <Text style={styles.rowLabel} numberOfLines={1}>
                  {t('common.settings', '设置')}
                </Text>
              </Pressable>
            </View>

            {botRows.length > 0 ? (
              <>
                <View style={styles.insetDivider} />
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t('alma.personal.switchCompanion', '切换智能体')}
                  </Text>
                  {partitionedBots.ungrouped.map((row) => {
                    const isCurrent = row.key === primaryBot?.key
                    return (
                      <Pressable
                        key={row.key}
                        accessibilityRole="button"
                        onPress={run(() => onSelectBot(row))}
                        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                      >
                        <Bot
                          size={17}
                          color={isCurrent ? colors.textPrimary : colors.textSecondary}
                          strokeWidth={1.65}
                        />
                        <Text
                          style={[styles.rowLabel, isCurrent && styles.rowLabelActive]}
                          numberOfLines={1}
                        >
                          {row.title}
                        </Text>
                        {isCurrent ? (
                          <Check size={16} color={colors.textPrimary} strokeWidth={1.9} />
                        ) : null}
                      </Pressable>
                    )
                  })}
                  {partitionedBots.folders.map((bucket) => (
                    <Fragment key={bucket.folder.id}>
                      <View style={styles.folderHeading}>
                        <Folder size={12.5} color={colors.textMuted} strokeWidth={1.65} />
                        <Text style={styles.folderHeadingText} numberOfLines={1}>
                          {bucket.folder.name}
                        </Text>
                      </View>
                      {bucket.rows.map((row) => {
                        const isCurrent = row.key === primaryBot?.key
                        return (
                          <Pressable
                            key={row.key}
                            accessibilityRole="button"
                            onPress={run(() => onSelectBot(row))}
                            style={({ pressed }) => [
                              styles.row,
                              styles.rowNested,
                              pressed && styles.pressed
                            ]}
                          >
                            <Bot
                              size={16}
                              color={isCurrent ? colors.textPrimary : colors.textSecondary}
                              strokeWidth={1.65}
                            />
                            <Text
                              style={[styles.rowLabel, isCurrent && styles.rowLabelActive]}
                              numberOfLines={1}
                            >
                              {row.title}
                            </Text>
                            {isCurrent ? (
                              <Check size={16} color={colors.textPrimary} strokeWidth={1.9} />
                            ) : null}
                          </Pressable>
                        )
                      })}
                    </Fragment>
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>
        </AlmaPopoverSurface>
      </View>
    </Modal>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1 },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent'
  },
  popover: {
    position: 'absolute',
    right: spacing.lg,
    width: 248,
    maxHeight: 400
  },
  scroll: { maxHeight: 384 },
  section: { paddingVertical: 2 },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
    marginVertical: 6,
    backgroundColor: colors.separator
  },
  sectionTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textMuted,
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 4
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    minHeight: 44,
    paddingHorizontal: 18
  },
  rowNested: {
    paddingLeft: 26
  },
  folderHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 2
  },
  folderHeadingText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    color: colors.textMuted,
    flexShrink: 1
  },
  rowLabel: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '400',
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
