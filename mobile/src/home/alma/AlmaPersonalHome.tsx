import { BlurTargetView } from 'expo-blur'
import { Ellipsis, MessagesSquare, Timer } from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import {
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent
} from 'react-native'
import { useSharedValue, withSpring } from 'react-native-reanimated'
import { agentStatusGroup } from '../../agents/agent-list-rows'
import type { AgentListRowHandlers } from '../../agents/MobileAgentListRows'
import { MobileBotAvatar } from '../../bots/MobileBotAvatar'
import { MobilePorcelainBotGlyph } from '../../bots/MobilePorcelainBotGlyph'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { AlmaBlurTargetContext } from '../../components/alma/AlmaBlurTargetContext'
import { AlmaGlassCircleButton } from '../../components/alma/AlmaFloatingChrome'
import { AlmaGlassSurface } from '../../components/alma/AlmaGlassSurface'
import {
  AlmaUnifiedSegmentControl,
  type AlmaUnifiedSegmentOption
} from '../../components/alma/AlmaUnifiedSegmentControl'
import { MobileEdgeFade } from '../../components/list/MobileEdgeFade'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { MobileHomeActivityTab } from '../tabs/MobileHomeActivityTab'
import type { MobileHomeData } from '../use-mobile-home-data'
import { filterMobileHomeDataByHost } from './alma-active-host-store'
import { collectHomeBotFolders } from './alma-bot-folders'
import { AlmaPersonalBotChat } from './AlmaPersonalBotChat'
import { AlmaPersonalMorePopover } from './AlmaPersonalMorePopover'
import { AlmaRoutinesPane } from './AlmaRoutinesPane'
import { AlmaRunningTasksSheet } from './AlmaRunningTasksSheet'
import type { AlmaBotRow } from './use-alma-primary-bot'

export type AlmaPersonalMode = 'chat' | 'today' | 'routines'
const MODE_ORDER: readonly AlmaPersonalMode[] = ['chat', 'today', 'routines']

type Props = {
  data: MobileHomeData
  active: boolean
  mode: AlmaPersonalMode
  onModeChange: (next: AlmaPersonalMode) => void
  visitedModes: ReadonlySet<AlmaPersonalMode>
  selectedHostId: string | null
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

/** Pixel-faithful Alma Personal Home: 72dp avatar, swipeable 3-pane pager, top-right popover. */
export function AlmaPersonalHome({
  data,
  active,
  mode,
  onModeChange,
  visitedModes,
  selectedHostId,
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
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const { width } = useWindowDimensions()
  const pageWidth = Math.max(320, Math.round(width))
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const homeBlurTargetRef = useRef<ComponentRef<typeof View>>(null)
  const settledIndexRef = useRef(MODE_ORDER.indexOf(mode))
  const swipeProgress = useSharedValue(Math.max(0, MODE_ORDER.indexOf(mode)))
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [tasksSheetOpen, setTasksSheetOpen] = useState(false)
  const [automationsHostId, setAutomationsHostId] = useState<string | null>(null)
  const [swipePrimed, setSwipePrimed] = useState(false)
  const [headerHeight, setHeaderHeight] = useState(98)

  const scopedData = useMemo(
    () => filterMobileHomeDataByHost(data, selectedHostId),
    [data, selectedHostId]
  )

  const totalNeedsYou = data.agentsNeedingYou.length + data.bots.needsYou
  // Count strictly active running work for the top-right timer badge to avoid duplicate orange dots.
  const runningAgentsCount = useMemo(
    () => data.activeAgents.filter((row) => agentStatusGroup(row.dotState) === 'working').length,
    [data.activeAgents]
  )

  const segments = useMemo<readonly AlmaUnifiedSegmentOption<AlmaPersonalMode>[]>(
    () => [
      { id: 'chat', label: t('alma.personal.tabChat', '对话') },
      {
        id: 'today',
        label: t('alma.personal.tabToday', '今日'),
        badge: scopedData.activityNeedsYou
      },
      { id: 'routines', label: t('alma.personal.tabRoutines', '例行任务') }
    ],
    [scopedData.activityNeedsYou, t]
  )

  const handleOpenFullBot = useCallback((row: AlmaBotRow) => onOpenBot(row), [onOpenBot])

  const botFolders = useMemo(() => collectHomeBotFolders(data.bots), [data.bots])
  const groupRows = useMemo(
    () =>
      data.bots.rows.filter(
        (row): row is Extract<HomeBotRow, { kind: 'group' }> => row.kind === 'group'
      ),
    [data.bots.rows]
  )

  useEffect(() => {
    const idx = MODE_ORDER.indexOf(mode)
    if (idx !== -1 && idx !== settledIndexRef.current) {
      settledIndexRef.current = idx
      swipeProgress.value = withSpring(idx, { damping: 18, stiffness: 280, mass: 0.78 })
      pagerRef.current?.scrollTo({ x: idx * pageWidth, animated: true })
    }
  }, [mode, pageWidth, swipeProgress])

  const handleSegmentSelect = useCallback(
    (next: AlmaPersonalMode) => {
      const idx = MODE_ORDER.indexOf(next)
      if (idx !== -1) {
        settledIndexRef.current = idx
        swipeProgress.value = withSpring(idx, { damping: 18, stiffness: 280, mass: 0.78 })
        pagerRef.current?.scrollTo({ x: idx * pageWidth, animated: true })
      }
      onModeChange(next)
    },
    [onModeChange, pageWidth, swipeProgress]
  )

  const handlePagerScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = event.nativeEvent.contentOffset.x / pageWidth
      swipeProgress.value = Math.max(0, Math.min(MODE_ORDER.length - 1, next))
    },
    [pageWidth, swipeProgress]
  )

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = Math.round(event.nativeEvent.contentOffset.x / pageWidth)
      const clamped = Math.max(0, Math.min(MODE_ORDER.length - 1, idx))
      settledIndexRef.current = clamped
      swipeProgress.value = withSpring(clamped, { damping: 13.5, stiffness: 250, mass: 0.68 })
      const next = MODE_ORDER[clamped]
      if (next && next !== mode) {
        triggerSelection()
        onModeChange(next)
      }
    },
    [mode, onModeChange, pageWidth, swipeProgress]
  )

  const effectiveHostId =
    selectedHostId ?? automationsHostId ?? scopedData.connectedHosts[0]?.id ?? null
  const automationsCanCreate =
    effectiveHostId != null && data.hostStates[effectiveHostId] === 'connected'
  const isChatMode = mode === 'chat'
  const mountToday = visitedModes.has('today') || mode === 'today' || swipePrimed
  const mountRoutines = visitedModes.has('routines') || mode === 'routines' || swipePrimed

  const headerFeatherColor = isChatMode ? colors.chatCanvas : colors.groupedPage
  const onHeaderLayout = useCallback((height: number) => {
    const rounded = Math.round(height)
    if (rounded > 0) {
      setHeaderHeight((cur) => (Math.abs(cur - rounded) >= 2 ? rounded : cur))
    }
  }, [])

  return (
    <View style={[styles.root, isChatMode ? styles.chatBg : styles.groupedBg]}>
      <BlurTargetView ref={homeBlurTargetRef} style={styles.body}>
        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          directionalLockEnabled
          nestedScrollEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          scrollEventThrottle={16}
          onScroll={handlePagerScroll}
          onScrollBeginDrag={() => {
            if (!swipePrimed) {
              setSwipePrimed(true)
            }
          }}
          onMomentumScrollEnd={handleMomentumEnd}
          style={styles.body}
        >
          <View style={[styles.page, styles.chatBg, { width: pageWidth }]}>
            <AlmaPersonalBotChat
              data={data}
              primaryBot={primaryBot}
              active={active && mode === 'chat'}
              headerInset={headerHeight}
              onOpenLists={() => onOpenLists('feed')}
              onNewBot={onNewBot}
              onReconnectHost={onReconnectHost}
              onOpenFullBot={handleOpenFullBot}
            />
          </View>

          <View style={[styles.page, styles.groupedBg, { width: pageWidth }]}>
            {mountToday ? (
              <MobileHomeActivityTab
                data={scopedData}
                agentHandlers={agentHandlers}
                active={active && mode === 'today'}
                hideHeader
                topInset={headerHeight}
              />
            ) : null}
          </View>

          <View style={[styles.page, styles.groupedBg, { width: pageWidth }]}>
            {mountRoutines ? (
              <AlmaRoutinesPane
                active={active && mode === 'routines'}
                scopedData={scopedData}
                runningAgentsCount={runningAgentsCount}
                automationsCanCreate={automationsCanCreate}
                effectiveHostId={effectiveHostId}
                topInset={headerHeight}
                onOpenTasksSheet={() => setTasksSheetOpen(true)}
                onOpenAutomations={onOpenAutomations}
                onCreateAutomation={onCreateAutomation}
                onHostChange={setAutomationsHostId}
              />
            ) : null}
          </View>
        </ScrollView>
      </BlurTargetView>

      <AlmaBlurTargetContext.Provider value={homeBlurTargetRef}>
        <View
          pointerEvents="box-none"
          style={styles.floatingHeader}
          onLayout={(event) => onHeaderLayout(event.nativeEvent.layout.height)}
        >
          <MobileEdgeFade edge="top" size={headerHeight + 28} color={headerFeatherColor} />
          <View style={styles.topRow} pointerEvents="box-none">
            <View style={styles.sideSlotLeft} pointerEvents="box-none">
              <AlmaGlassCircleButton
                icon={MessagesSquare}
                accessibilityLabel={t('alma.personal.openLists', '对话与工作区')}
                badge={totalNeedsYou}
                onPress={() => onOpenLists('feed')}
              />
            </View>

            <AlmaGlassSurface borderRadius={22} intensity={30} style={styles.heroAvatarGlass}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={primaryBot?.title ?? t('alma.personal.assistant', '个人助手')}
                onPress={() => {
                  triggerSelection()
                  setSwitcherOpen(true)
                }}
                style={({ pressed }) => [styles.heroAvatarPress, pressed && styles.pressed]}
              >
                {primaryBot ? (
                  <MobileBotAvatar
                    avatar={mobileBotAvatarSource(primaryBot.bot, primaryBot.computerKey)}
                    size={32}
                  />
                ) : (
                  <MobilePorcelainBotGlyph size={30} />
                )}
              </Pressable>
            </AlmaGlassSurface>

            <View style={styles.sideSlotRight} pointerEvents="box-none">
              <AlmaGlassCircleButton
                icon={Timer}
                accessibilityLabel={t('alma.personal.runningTasks', '运行中的任务')}
                badge={runningAgentsCount}
                onPress={() => setTasksSheetOpen(true)}
              />
              <AlmaGlassCircleButton
                icon={Ellipsis}
                accessibilityLabel={t('alma.personal.moreOptions', '更多选项')}
                onPress={() => setSwitcherOpen(true)}
              />
            </View>
          </View>

          <View style={styles.segmentRow} pointerEvents="box-none">
            <AlmaUnifiedSegmentControl
              options={segments}
              value={mode}
              scrollProgress={swipeProgress}
              onChange={handleSegmentSelect}
            />
          </View>
        </View>
      </AlmaBlurTargetContext.Provider>

      <AlmaRunningTasksSheet
        visible={tasksSheetOpen}
        data={scopedData}
        agentHandlers={agentHandlers}
        onOpenAllAgents={() => onOpenLists('agents')}
        onClose={() => setTasksSheetOpen(false)}
      />

      <AlmaPersonalMorePopover
        visible={switcherOpen}
        primaryBot={primaryBot}
        botRows={botRows}
        botFolders={botFolders}
        groupRows={groupRows}
        onSelectBot={(row) => {
          onSelectBot(row)
          handleSegmentSelect('chat')
        }}
        onOpenBot={onOpenBot}
        onNewBot={onNewBot}
        onOpenSettings={onOpenSettings}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: { flex: 1 },
  chatBg: { backgroundColor: colors.chatCanvas },
  groupedBg: { backgroundColor: colors.groupedPage },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 12,
    paddingTop: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: 6
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sideSlotLeft: {
    width: 88,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start'
  },
  sideSlotRight: {
    width: 88,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8
  },
  heroAvatarGlass: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center'
  },
  heroAvatarPress: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center'
  },
  segmentRow: { alignItems: 'center', marginTop: 8, zIndex: 2 },
  body: { flex: 1 },
  page: { flex: 1 },
  pressed: { opacity: feedback.pressedOpacity, transform: [{ scale: 0.95 }] }
}))
