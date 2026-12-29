import { Bot, Brain, ChevronDown, Plus, Search, Settings, Users } from 'lucide-react-native'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { MobilePorcelainBotGlyph } from '../../bots/MobilePorcelainBotGlyph'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import {
  AlmaGlassCircleButton,
  AlmaSegmentedPill,
  type AlmaSegmentOption
} from '../../components/alma/AlmaFloatingChrome'
import { ActionSheetModal, type ActionSheetAction } from '../../components/sheets/ActionSheetModal'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { MobileHomeActivityTab } from '../tabs/MobileHomeActivityTab'
import { MobileHomeAutomationsTab } from '../tabs/MobileHomeAutomationsTab'
import { MobileHomeFab } from '../tabs/MobileHomeFab'
import { HomeTabPane } from '../tabs/MobileHomeTabBar'
import type { MobileHomeData } from '../use-mobile-home-data'
import { AlmaPersonalBotChat } from './AlmaPersonalBotChat'
import { useAlmaPrimaryBot, type AlmaBotRow } from './use-alma-primary-bot'

export type AlmaPersonalMode = 'chat' | 'today' | 'routines'

const FAB_CLEARANCE = 56 + spacing.lg + 6 + spacing.md

type Props = {
  data: MobileHomeData
  active: boolean
  mode: AlmaPersonalMode
  onModeChange: (next: AlmaPersonalMode) => void
  visitedModes: ReadonlySet<AlmaPersonalMode>
  agentHandlers: AgentListRowHandlers
  onOpenLists: () => void
  onOpenBot: (row: HomeBotRow, paneKey?: string) => void
  onOpenSettings: () => void
  onOpenAutomations: (hostId: string) => void
  onCreateAutomation: (hostId: string) => void
  onReconnectHost: (hostId: string) => void
  onNewBot?: () => void
}

/**
 * Alma-style Personal Home: opens directly onto the primary living mini-bot chat,
 * framed by a floating translucent 3-part header and a Chat | Today | Routines pill.
 */
export function AlmaPersonalHome({
  data,
  active,
  mode,
  onModeChange,
  visitedModes,
  agentHandlers,
  onOpenLists,
  onOpenBot,
  onOpenSettings,
  onOpenAutomations,
  onCreateAutomation,
  onReconnectHost,
  onNewBot
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const { primaryBot, botRows, selectBot } = useAlmaPrimaryBot(data.bots.rows)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [automationsHostId, setAutomationsHostId] = useState<string | null>(null)

  const totalNeedsYou = data.agentsNeedingYou.length + data.bots.needsYou

  const segments = useMemo<readonly AlmaSegmentOption<AlmaPersonalMode>[]>(
    () => [
      { id: 'chat', label: t('alma.personal.tabChat', '对话') },
      {
        id: 'today',
        label: t('alma.personal.tabToday', '今日'),
        badge: data.activityNeedsYou
      },
      { id: 'routines', label: t('alma.personal.tabRoutines', '自动化') }
    ],
    [data.activityNeedsYou, t]
  )

  const handleOpenFullBot = useCallback((row: AlmaBotRow) => onOpenBot(row), [onOpenBot])

  const groupRows = useMemo(
    () =>
      data.bots.rows.filter(
        (row): row is Extract<HomeBotRow, { kind: 'group' }> => row.kind === 'group'
      ),
    [data.bots.rows]
  )

  const switcherActions = useMemo<ActionSheetAction[]>(() => {
    const actions: ActionSheetAction[] = botRows.map((row) => ({
      id: `bot:${row.key}`,
      label:
        row.key === primaryBot?.key
          ? `${row.title}  ·  ${t('alma.personal.current', '当前')}`
          : row.title,
      icon: Bot,
      onPress: () => {
        selectBot(row)
        onModeChange('chat')
      }
    }))
    if (primaryBot) {
      actions.push({
        id: 'open-full-bot',
        label: t('alma.personal.openBotSpace', '打开 {{name}} 完整工作区', {
          name: primaryBot.title
        }),
        icon: Brain,
        onPress: () => onOpenBot(primaryBot)
      })
    }
    for (const group of groupRows.slice(0, 3)) {
      actions.push({
        id: `group:${group.key}`,
        label: `${t('bots.groups.groupPrefix', '群组')} · ${group.title}`,
        icon: Users,
        onPress: () => onOpenBot(group)
      })
    }
    if (onNewBot) {
      actions.push({
        id: 'new-bot',
        label: t('bots.section.newBot', '新建智能体'),
        icon: Plus,
        onPress: onNewBot
      })
    }
    return actions
  }, [botRows, groupRows, onModeChange, onNewBot, onOpenBot, primaryBot, selectBot, t])

  const statusColor = !primaryBot
    ? colors.textMuted
    : primaryBot.offline
      ? colors.textMuted
      : primaryBot.dot === 'permission'
        ? colors.agentQuestion
        : primaryBot.dot === 'working'
          ? colors.agentWorking
          : colors.agentDone

  const automationsHasFab =
    automationsHostId != null && data.hostStates[automationsHostId] === 'connected'
  const automationsBottomInset = spacing.xl + (automationsHasFab ? FAB_CLEARANCE : 0)
  const isChatMode = mode === 'chat'

  return (
    <View style={[styles.root, isChatMode ? styles.chatBg : styles.groupedBg]}>
      <View style={[styles.header, isChatMode ? styles.headerChat : styles.headerGrouped]}>
        <View style={styles.topRow}>
          <AlmaGlassCircleButton
            icon={Search}
            accessibilityLabel={t('alma.personal.openLists', '全部工作区与智能体')}
            badge={totalNeedsYou}
            onPress={onOpenLists}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={primaryBot?.title ?? t('alma.personal.assistant', '个人助手')}
            onPress={() => {
              triggerSelection()
              if (switcherActions.length > 0) {
                setSwitcherOpen(true)
              } else {
                onOpenLists()
              }
            }}
            style={({ pressed }) => [styles.companionPill, pressed && styles.pressed]}
          >
            <View style={styles.companionAvatar}>
              {primaryBot ? (
                <MobileBotAvatar
                  avatar={mobileBotAvatarSource(primaryBot.bot, primaryBot.computerKey)}
                  size={30}
                />
              ) : (
                <MobilePorcelainBotGlyph size={28} />
              )}
            </View>
            <View style={styles.companionText}>
              <View style={styles.nameRow}>
                <Text style={styles.companionName} numberOfLines={1}>
                  {primaryBot?.title ?? t('alma.personal.assistant', '个人助手')}
                </Text>
                <View style={[styles.liveDot, { backgroundColor: statusColor }]} />
                {botRows.length > 1 || groupRows.length > 0 ? (
                  <ChevronDown size={14} color={colors.textMuted} strokeWidth={2.2} />
                ) : null}
              </View>
              {primaryBot?.hostLabel ? (
                <Text style={styles.companionSub} numberOfLines={1}>
                  {primaryBot.hostLabel}
                </Text>
              ) : null}
            </View>
          </Pressable>
          <AlmaGlassCircleButton
            icon={primaryBot ? Brain : Settings}
            accessibilityLabel={
              primaryBot
                ? t('alma.personal.botMemory', '助手记忆与完整空间')
                : t('common.settings', '设置')
            }
            onPress={() => {
              if (primaryBot) {
                onOpenBot(primaryBot)
              } else {
                onOpenSettings()
              }
            }}
          />
        </View>
        <View style={styles.segmentRow}>
          <AlmaSegmentedPill options={segments} value={mode} onChange={onModeChange} />
        </View>
      </View>

      <View style={styles.body}>
        <HomeTabPane visible={mode === 'chat'} spinnerActive={active && mode === 'chat'}>
          <AlmaPersonalBotChat
            data={data}
            primaryBot={primaryBot}
            active={active && mode === 'chat'}
            onOpenLists={onOpenLists}
            onNewBot={onNewBot}
            onReconnectHost={onReconnectHost}
            onOpenFullBot={handleOpenFullBot}
          />
        </HomeTabPane>
        {visitedModes.has('today') ? (
          <HomeTabPane visible={mode === 'today'} spinnerActive={active && mode === 'today'}>
            <MobileHomeActivityTab
              data={data}
              agentHandlers={agentHandlers}
              active={active && mode === 'today'}
              hideHeader
            />
          </HomeTabPane>
        ) : null}
        {visitedModes.has('routines') ? (
          <HomeTabPane visible={mode === 'routines'} spinnerActive={active && mode === 'routines'}>
            <MobileHomeAutomationsTab
              active={active && mode === 'routines'}
              hosts={data.sortedHosts}
              connectedHosts={data.connectedHosts}
              hostCatalog={data.hostCatalog}
              hostCatalogLoaded={data.hostCatalogLoaded}
              hostCatalogAuthoritative={data.hostCatalogAuthoritative}
              hostStates={data.hostStates}
              bottomInset={automationsBottomInset}
              onOpenAutomations={onOpenAutomations}
              onHostChange={setAutomationsHostId}
              hideHeader
            />
          </HomeTabPane>
        ) : null}
        <MobileHomeFab
          visible={mode === 'routines' && automationsHasFab}
          accessibilityLabel={t('home.automationsTab.newAutomation', 'New automation')}
          bottom={spacing.lg}
          onPress={() => {
            if (automationsHasFab) {
              onCreateAutomation(automationsHostId)
            }
          }}
        />
      </View>

      <ActionSheetModal
        visible={switcherOpen}
        title={t('alma.personal.switchCompanion', '切换个人助手')}
        actions={switcherActions}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1 },
  chatBg: { backgroundColor: colors.chatCanvas },
  groupedBg: { backgroundColor: colors.groupedPage },
  header: {
    paddingTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator
  },
  headerChat: {
    backgroundColor: colors.chatCanvas
  },
  headerGrouped: {
    backgroundColor: colors.groupedPage
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  companionPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radii.pill
  },
  companionAvatar: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center'
  },
  companionText: {
    minWidth: 0,
    flexShrink: 1,
    alignItems: 'flex-start'
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  companionName: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.textPrimary,
    flexShrink: 1
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill
  },
  companionSub: {
    fontSize: 11,
    lineHeight: 14,
    color: colors.textMuted
  },
  segmentRow: {
    alignItems: 'center',
    marginTop: spacing.xs
  },
  body: {
    flex: 1
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
