import { Compass, Plus, RefreshCw } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { MobilePorcelainBotGlyph } from '../../bots/MobilePorcelainBotGlyph'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

type Props = {
  /** Unreachable computer name when disconnected, so the user understands why existing bots aren't listed yet. */
  offlineHostName?: string | null
  onNewBot?: () => void
  onReconnectHost?: () => void
  onBrowseWorkspaces?: () => void
  /** Renders inside a rounded card (for grouped pages like Lists Hub); false for full-bleed canvas. */
  card?: boolean
}

/**
 * Friendly empty state for Bots / Recent Agents views:
 * always guides the user to create a new bot (and reconnect if their paired desktop is offline).
 */
export function AlmaBotsEmptyCard({
  offlineHostName,
  onNewBot,
  onReconnectHost,
  onBrowseWorkspaces,
  card = true
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()

  const isOffline = Boolean(offlineHostName)
  const title = t('alma.bots.emptyTitle', '还没有智能体')
  const subtitle = isOffline
    ? t(
        'alma.bots.emptyOfflineHint',
        '{{host}} 当前未连接。重连后会自动同步已有智能体，也可以直接新建一个智能体。',
        { host: offlineHostName }
      )
    : t('alma.bots.emptyOnlineHint', '创建一个专属智能体，随时在这里对话、委派任务和查看今日进展。')

  return (
    <View style={[styles.wrap, card && styles.card]}>
      <View style={styles.avatarTile}>
        <MobilePorcelainBotGlyph size={56} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.actions}>
        {onNewBot ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onNewBot()
            }}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Plus size={15} color={colors.onAccent} strokeWidth={2.2} />
            <Text style={styles.primaryBtnText}>{t('bots.section.newBot', '新建智能体')}</Text>
          </Pressable>
        ) : null}

        {isOffline && onReconnectHost ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onReconnectHost()
            }}
            style={({ pressed }) => [
              onNewBot ? styles.secondaryBtn : styles.primaryBtn,
              pressed && styles.pressed
            ]}
          >
            <RefreshCw
              size={14}
              color={onNewBot ? colors.textPrimary : colors.onAccent}
              strokeWidth={2}
            />
            <Text style={onNewBot ? styles.secondaryBtnText : styles.primaryBtnText}>
              {t('alma.bots.reconnectHost', '重新连接')}
            </Text>
          </Pressable>
        ) : null}

        {onBrowseWorkspaces ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onBrowseWorkspaces()
            }}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Compass size={14} color={colors.textPrimary} strokeWidth={2} />
            <Text style={styles.secondaryBtnText}>
              {t('alma.personal.browseWorkspaces', '浏览工作区')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: spacing.xl,
    gap: 8
  },
  card: {
    marginTop: spacing.md,
    borderRadius: 20,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  avatarTile: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4
  },
  title: {
    fontSize: 16.5,
    lineHeight: 22,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center'
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    backgroundColor: colors.accentBlue
  },
  primaryBtnText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.onAccent
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  secondaryBtnText: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textPrimary
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
