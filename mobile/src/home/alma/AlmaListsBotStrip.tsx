import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { AlmaBotRow } from './use-alma-primary-bot'

/** Real Alma-style horizontal strip of living companion faces; tapping jumps straight into 1v1 chat. */
export function AlmaListsBotStrip({
  botRows,
  primaryBotKey,
  onPickBot
}: {
  botRows: readonly AlmaBotRow[]
  primaryBotKey: string | null
  onPickBot: (row: AlmaBotRow) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  if (botRows.length === 0) {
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
        return (
          <Pressable
            key={row.key}
            accessibilityRole="button"
            accessibilityLabel={row.title}
            onPress={() => {
              triggerSelection()
              onPickBot(row)
            }}
            style={({ pressed }) => [styles.botChip, pressed && styles.pressed]}
          >
            <View style={[styles.botFaceWrap, isCurrent && styles.botFaceWrapActive]}>
              <MobileBotAvatar avatar={mobileBotAvatarSource(row.bot, row.computerKey)} size={32} />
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
  botFaceWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center'
  },
  botFaceWrapActive: {
    borderWidth: 1.5,
    borderColor: colors.textPrimary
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
