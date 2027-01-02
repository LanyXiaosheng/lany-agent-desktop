import { Bot, Compass, Plus, RefreshCw } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { MobilePorcelainBotGlyph } from '../../bots/MobilePorcelainBotGlyph'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { AlmaBotRow } from './use-alma-primary-bot'

export function AlmaPersonalWakingState() {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  return (
    <View style={styles.stateWrap}>
      <View style={styles.avatarGlow}>
        <MobilePorcelainBotGlyph size={60} />
      </View>
      <Text style={styles.stateTitle}>{t('alma.personal.waking', '正在唤醒个人助手…')}</Text>
      <Text style={styles.stateSubtitle}>
        {t('alma.personal.connectingHint', '正在同步你的桌面工作区与智能体对话')}
      </Text>
    </View>
  )
}

export function AlmaPersonalNoBotsState({
  offlineHostName,
  onNewBot,
  onReconnectHost,
  onOpenLists
}: {
  offlineHostName?: string | null
  onNewBot?: () => void
  onReconnectHost?: () => void
  onOpenLists: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  return (
    <View style={styles.stateWrap}>
      <View style={styles.avatarGlow}>
        <MobilePorcelainBotGlyph size={68} />
      </View>
      <Text style={styles.stateTitle}>{t('alma.personal.emptyTitle', '开启你的个人智能助手')}</Text>
      <Text style={styles.stateSubtitle}>
        {offlineHostName
          ? t(
              'alma.personal.emptyOfflineSubtitle',
              '{{host}} 当前未连接。重连后可同步已有智能体，或创建一个专属智能体开始对话。',
              { host: offlineHostName }
            )
          : t(
              'alma.personal.emptySubtitle',
              '创建一个专属 Bot，随时在这里对话、委派任务和查看今日进展。'
            )}
      </Text>
      <View style={styles.actionRow}>
        {onNewBot ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onNewBot()
            }}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Plus size={16} color={colors.onAccent} strokeWidth={2.2} />
            <Text style={styles.primaryBtnText}>{t('bots.section.newBot', '新建智能体')}</Text>
          </Pressable>
        ) : null}
        {offlineHostName && onReconnectHost ? (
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
              size={15}
              color={onNewBot ? colors.textPrimary : colors.onAccent}
              strokeWidth={2}
            />
            <Text style={onNewBot ? styles.secondaryBtnText : styles.primaryBtnText}>
              {t('common.reconnect', '重新连接')}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelection()
            onOpenLists()
          }}
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
        >
          <Compass size={16} color={colors.textPrimary} strokeWidth={2} />
          <Text style={styles.secondaryBtnText}>
            {t('alma.personal.browseWorkspaces', '浏览工作区')}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

export function AlmaPersonalBotPendingState({
  botRow,
  isOffline,
  onReconnectHost,
  onOpenFullBot
}: {
  botRow: AlmaBotRow
  isOffline: boolean
  onReconnectHost: (hostId: string) => void
  onOpenFullBot: (row: AlmaBotRow) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const avatar = mobileBotAvatarSource(botRow.bot, botRow.computerKey)
  return (
    <View style={styles.stateWrap}>
      <View style={styles.avatarGlow}>
        <MobileBotAvatar avatar={avatar} size={64} />
      </View>
      <Text style={styles.stateTitle}>{botRow.title}</Text>
      <Text style={styles.stateSubtitle}>
        {isOffline
          ? t('alma.personal.offlineHint', '{{host}} 当前未连接，重连后即可继续对话。', {
              host: botRow.hostLabel || '桌面端'
            })
          : t('alma.personal.openingChat', '正在连接主对话…')}
      </Text>
      {isOffline ? (
        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onReconnectHost(botRow.pairedHostId)
            }}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <RefreshCw size={15} color={colors.onAccent} strokeWidth={2.2} />
            <Text style={styles.primaryBtnText}>{t('common.reconnect', '重新连接')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onOpenFullBot(botRow)
            }}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Bot size={15} color={colors.textPrimary} strokeWidth={2} />
            <Text style={styles.secondaryBtnText}>
              {t('alma.personal.openBotSpace', '打开完整空间')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  stateWrap: {
    flex: 1,
    backgroundColor: colors.chatCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: 56
  },
  avatarGlow: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg
  },
  stateTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.xs
  },
  stateSubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xl
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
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
    height: 42,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  secondaryBtnText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textPrimary
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
