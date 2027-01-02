import { Plus } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { AlmaBotRow } from './use-alma-primary-bot'

/** Horizontal strip of companion faces with live status badges; tapping jumps straight into 1v1 chat. */
export function AlmaListsBotStrip({
  botRows,
  primaryBotKey,
  onPickBot,
  onNewBot
}: {
  botRows: readonly AlmaBotRow[]
  primaryBotKey: string | null
  onPickBot: (row: AlmaBotRow) => void
  onNewBot?: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  if (botRows.length === 0 && !onNewBot) {
    return null
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.botStrip}
    >
      {botRows.slice(0, 12).map((row) => {
        const isCurrent = row.key === primaryBotKey
        const needsAttention = row.needsYou > 0
        const hasUnread = row.unread
        const statusDotColor = needsAttention
          ? colors.agentQuestion
          : hasUnread
            ? colors.accentBlue
            : null
        return (
          <Pressable
            key={row.key}
            accessibilityRole="button"
            accessibilityLabel={row.title}
            onPress={() => {
              triggerSelection()
              onPickBot(row)
            }}
            style={({ pressed }) => [
              styles.botChip,
              row.offline && styles.botChipOffline,
              pressed && styles.pressed
            ]}
          >
            <View style={[styles.botFaceWrap, isCurrent && styles.botFaceWrapActive]}>
              <MobileBotAvatar avatar={mobileBotAvatarSource(row.bot, row.computerKey)} size={34} />
              {statusDotColor ? (
                <View style={[styles.statusBadge, { backgroundColor: statusDotColor }]} />
              ) : null}
            </View>
            <Text
              style={[styles.botChipLabel, isCurrent && styles.botChipLabelActive]}
              numberOfLines={1}
            >
              {row.title}
            </Text>
          </Pressable>
        )
      })}
      {onNewBot ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('alma.lists.newBot', '新建智能体')}
          onPress={() => {
            triggerSelection()
            onNewBot()
          }}
          style={({ pressed }) => [styles.botChip, pressed && styles.pressed]}
        >
          <View style={styles.newBotCircle}>
            <Plus size={18} color={colors.textSecondary} strokeWidth={1.9} />
          </View>
          <Text style={styles.botChipLabel} numberOfLines={1}>
            {t('alma.lists.newShort', '新建')}
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  botStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: spacing.lg,
    paddingTop: 6,
    paddingBottom: 2
  },
  botChip: {
    width: 54,
    alignItems: 'center',
    gap: 4
  },
  botChipOffline: {
    opacity: 0.55
  },
  botFaceWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center'
  },
  botFaceWrapActive: {
    borderWidth: 1.6,
    borderColor: colors.textPrimary
  },
  statusBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 2,
    borderColor: colors.bgBase
  },
  newBotCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center'
  },
  botChipLabel: {
    fontSize: 11,
    lineHeight: 14,
    color: colors.textSecondary,
    textAlign: 'center'
  },
  botChipLabelActive: {
    color: colors.textPrimary,
    fontWeight: '600'
  },
  pressed: {
    opacity: feedback.pressedOpacity,
    transform: [{ scale: 0.95 }]
  }
}))
