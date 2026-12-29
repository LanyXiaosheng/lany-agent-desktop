import {
  Bot,
  Brain,
  Ellipsis,
  MessagesSquare,
  Plus,
  Settings,
  Timer,
  Users
} from 'lucide-react-native'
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
import { feedback, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { MobileHomeActivityTab } from '../tabs/MobileHomeActivityTab'
import { MobileHomeAutomationsTab } from '../tabs/MobileHomeAutomationsTab'
import { HomeTabPane } from '../tabs/MobileHomeTabBar'
import type { MobileHomeData } from '../use-mobile-home-data'
import { AlmaPersonalBotChat } from './AlmaPersonalBotChat'
import type { AlmaBotRow } from './use-alma-primary-bot'

export type AlmaPersonalMode = 'chat' | 'today' | 'routines'

type Props = {
  data: MobileHomeData
  active: boolean
  mode: AlmaPersonalMode
  onModeChange: (next: AlmaPersonalMode) => void
  visitedModes: ReadonlySet<AlmaPersonalMode>
  primaryBot: AlmaBotRow | null
  botRows: readonly AlmaBotRow[]
  onSelectBot: (row: AlmaBotRow) => void
  agentHandlers: AgentListRowHandlers
  onOpenLists: (initialTab?: 'feed' | 'agents' | 'bots' | 'usage') => void
  onOpenBot: (row: HomeBotRow, paneKey?: string) => void
  onOpenSettings: () => void
  onOpenAutomations: (hostId: string) => void
  onCreateAutomation: (hostId: string) => void
  onReconnectHost: (hostId: string) => void
  onNewBot?: () => void
}

/** Pixel-faithful Alma Personal Home: centered 72dp avatar, single-layer pill, and 3-part floating chrome. */
export function AlmaPersonalHome({
  data,
  active,
  mode,
  onModeChange,
  visitedModes,
  primaryBot,
  botRows,
  onSelectBot,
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
  const t = useMobileTranslation()
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [automationsHostId, setAutomationsHostId] = useState<string | null>(null)

  const totalNeedsYou = data.agentsNeedingYou.length + data.bots.needsYou
  const runningAgentsCount = data.activeAgents.length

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

  const moreActions = useMemo<ActionSheetAction[]>(() => {
    const actions: ActionSheetAction[] = botRows.map((row) => ({
      id: `bot:${row.key}`,
      label:
        row.key === primaryBot?.key
          ? `${row.title}  ·  ${t('alma.personal.current', '当前')}`
          : row.title,
      icon: Bot,
      onPress: () => {
        onSelectBot(row)
        onModeChange('chat')
      }
    }))
    if (primaryBot) {
      actions.push({
        id: 'open-full-bot',
        label: t('alma.personal.openBotSpace', '打开 {{name}} 记忆与完整空间', {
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
    actions.push({
      id: 'settings',
      label: t('common.settings', '设置'),
      icon: Settings,
      onPress: onOpenSettings
    })
    return actions
  }, [
    botRows,
    groupRows,
    onModeChange,
    onNewBot,
    onOpenBot,
    onOpenSettings,
    onSelectBot,
    primaryBot,
    t
  ])

  const automationsCanCreate =
    automationsHostId != null && data.hostStates[automationsHostId] === 'connected'
  const isChatMode = mode === 'chat'
  const dateHeading = useMemo(() => {
    const now = new Date(data.agentList.now)
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${days[now.getDay()] ?? ''}`
  }, [data.agentList.now])

  return (
    <View style={[styles.root, isChatMode ? styles.chatBg : styles.groupedBg]}>
      <View style={[styles.header, isChatMode ? styles.chatBg : styles.groupedBg]}>
        <View style={styles.topRow}>
          <View style={styles.sideSlotLeft}>
            <AlmaGlassCircleButton
              icon={MessagesSquare}
              accessibilityLabel={t('alma.personal.openLists', '对话与工作区')}
              badge={totalNeedsYou}
              onPress={() => onOpenLists('feed')}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={primaryBot?.title ?? t('alma.personal.assistant', '个人助手')}
            onPress={() => {
              triggerSelection()
              setSwitcherOpen(true)
            }}
            style={({ pressed }) => [styles.heroAvatarCircle, pressed && styles.pressed]}
          >
            {primaryBot ? (
              <MobileBotAvatar
                avatar={mobileBotAvatarSource(primaryBot.bot, primaryBot.computerKey)}
                size={52}
              />
            ) : (
              <MobilePorcelainBotGlyph size={50} />
            )}
          </Pressable>

          <View style={styles.sideSlotRight}>
            <AlmaGlassCircleButton
              icon={Timer}
              accessibilityLabel={t('alma.personal.runningTasks', '运行中的智能体')}
              badge={runningAgentsCount}
              onPress={() => onOpenLists('agents')}
            />
            <AlmaGlassCircleButton
              icon={Ellipsis}
              accessibilityLabel={t('alma.personal.moreOptions', '更多选项')}
              onPress={() => setSwitcherOpen(true)}
            />
          </View>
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
            onOpenLists={() => onOpenLists('feed')}
            onNewBot={onNewBot}
            onReconnectHost={onReconnectHost}
            onOpenFullBot={handleOpenFullBot}
          />
        </HomeTabPane>

        {visitedModes.has('today') ? (
          <HomeTabPane visible={mode === 'today'} spinnerActive={active && mode === 'today'}>
            <View style={styles.editorialHero}>
              <Text style={styles.editorialHeroTitle}>{dateHeading}</Text>
              <Text style={styles.editorialHeroSub}>
                {data.activityNeedsYou > 0
                  ? t('alma.today.summaryPending', '{{count}} 项等待你处理', {
                      count: data.activityNeedsYou
                    })
                  : t('alma.today.summaryCalm', '所有进展已同步，暂无阻塞事项')}
              </Text>
            </View>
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
            <View style={styles.editorialHero}>
              <Text style={styles.routinesLead}>
                <Text style={styles.routinesLeadStrong}>
                  {t('alma.routines.leadStrong', '定时自动化。')}
                </Text>{' '}
                {t('alma.routines.leadMuted', '任务完成后会在对话里第一时间告诉你。')}
              </Text>
            </View>
            <View style={styles.body}>
              <MobileHomeAutomationsTab
                active={active && mode === 'routines'}
                hosts={data.sortedHosts}
                connectedHosts={data.connectedHosts}
                hostCatalog={data.hostCatalog}
                hostCatalogLoaded={data.hostCatalogLoaded}
                hostCatalogAuthoritative={data.hostCatalogAuthoritative}
                hostStates={data.hostStates}
                bottomInset={spacing.xxl + 64}
                onOpenAutomations={onOpenAutomations}
                onHostChange={setAutomationsHostId}
                hideHeader
              />
            </View>
            {automationsCanCreate ? (
              <View style={styles.newRoutineBar}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    triggerSelection()
                    onCreateAutomation(automationsHostId)
                  }}
                  style={({ pressed }) => [styles.newRoutineCard, pressed && styles.pressed]}
                >
                  <Text style={styles.newRoutineStrong}>{t('common.new', '新建')}</Text>
                  <Text style={styles.newRoutineHint}>
                    {t('alma.routines.orSayInChat', '或直接在对话里告诉我定时计划')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </HomeTabPane>
        ) : null}
      </View>

      <ActionSheetModal
        visible={switcherOpen}
        title={primaryBot?.title ?? t('alma.personal.switchCompanion', '切换个人助手')}
        message={primaryBot?.hostLabel ? `${primaryBot.hostLabel}` : undefined}
        actions={moreActions}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1 },
  chatBg: { backgroundColor: colors.chatCanvas },
  groupedBg: { backgroundColor: colors.groupedPage },
  header: { paddingTop: 6, paddingHorizontal: spacing.lg, paddingBottom: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sideSlotLeft: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start'
  },
  sideSlotRight: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8
  },
  heroAvatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.bgRaised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  segmentRow: { alignItems: 'center', marginTop: -6, zIndex: 2 },
  body: { flex: 1 },
  editorialHero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs
  },
  editorialHeroTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.textPrimary
  },
  editorialHeroSub: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary
  },
  routinesLead: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: colors.textSecondary
  },
  routinesLeadStrong: {
    color: colors.textPrimary,
    fontWeight: '700'
  },
  newRoutineBar: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.xs
  },
  newRoutineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderRadius: 18,
    backgroundColor: colors.bgBase,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  newRoutineStrong: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary
  },
  newRoutineHint: {
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
    flexShrink: 1
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
