import { useRef, useState, useSyncExternalStore } from 'react'
import { Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { GestureDetector } from 'react-native-gesture-handler'
import {
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Folder,
  MoreHorizontal,
  PanelLeftOpen
} from 'lucide-react-native'
import { MobileBotAvatar } from '../bots/MobileBotAvatar'
import { AlmaGlassSurface } from '../components/alma/AlmaGlassSurface'
import { MobileEdgeFade } from '../components/list/MobileEdgeFade'
import { StatusDot } from '../components/feedback/StatusDot'
import { ItemsIcon, ItemsNeedYouIcon } from '../components/icons/ItemsIcons'
import { NavBarRefreshLine } from '../components/nav-bar/NavBar'
import { useRefreshHint } from '../query/refresh-hint'
import { NavBarButton } from '../components/nav-bar/NavBarButton'
import { MobileSessionHeaderMoreMenu } from './MobileSessionHeaderMoreMenu'
import { mobileSessionHeaderMenuScopeKey } from './mobile-header-menu-target'
import { MobileSessionTitleBlock } from './MobileSessionTitleBlock'
import { MobileSessionTabMark } from './tabs/MobileSessionTabMark'
import { isForkedChatTab } from './tabs/mobile-session-tab-rows'
import { useMobileSessionTabSwipe } from './tabs/use-mobile-session-tab-swipe'
import {
  useMobileSessionTabSummaries,
  usePublishTabSummaries,
  type MobileSessionTabSummaryChannel
} from './tabs/use-mobile-session-tab-summaries'
import { useNow } from '../hooks/use-now'
import type { MobileSessionSidebar } from './tabs/use-mobile-session-sidebar'
import { mobileForkAccessibleName } from './fork/mobile-fork-marked-name'
import { stylesSheet } from './mobile-session-styles'
import { pressedStyle, radii, spacing } from '../theme/mobile-theme'
import { useThemedStyles } from '../theme/themed-styles'
import { useMobileColors } from '../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { useHostSidebarReveal } from '../layout/host-sidebar-reveal'
import type { MobileSessionController } from './use-mobile-session-controller'
import { useTopChromeSpace } from '../layout/use-top-chrome-space'
import { useKeyboardPersistingTaps } from '../platform/keyboard/keyboard-persisting-taps'

/** Symmetrical 3-slot frosted floating bar (v0.0.85): `<` | centered 2-line glass pill | `···` (+ dynamic sub-pill). */
export function MobileSessionHeader({
  controller,
  summaries,
  sidebar,
  connectionIssue,
  floating = false,
  onFloatingHeight
}: {
  controller: MobileSessionController
  summaries: MobileSessionTabSummaryChannel
  sidebar: MobileSessionSidebar
  /** Something is wrong with the connection, so a floating sub-pill shows the status/retry below the bar. */
  connectionIssue: boolean
  /** Floats transparently over Native Chat so transcript rows glide behind the frosted chrome. */
  floating?: boolean
  onFloatingHeight?: (height: number) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const {
    hostId,
    worktreeId,
    forceReconnectHost,
    worktreeName,
    setHeaderMoreActionsTarget,
    requestLeaveSession,
    showConnectionRetry,
    terminalSummary,
    routeBot,
    botStatus,
    itemsOnPhone,
    activePanel,
    handlePanelTap,
    openBotPanel,
    terminalResume,
    connState,
    statusDot,
    activeSessionTab,
    activeSessionTabId,
    activeSessionTabIdRef,
    openAfterKeyboardDismiss
  } = controller
  // A switched-back terminal shows its last screen at once; only a slow catch-up shows the refresh line.
  const catchingUp = useSyncExternalStore(terminalResume.subscribe, terminalResume.anyCatchingUp)
  // While offline the header already says so; a resume queued for the reconnect isn't a refresh.
  const showRefreshLine = useRefreshHint(catchingUp && connState === 'connected')
  const moreRef = useRef<HostInstance>(null)
  const titleRef = useRef<HostInstance>(null)
  const [measuredHeight, setMeasuredHeight] = useState(92)
  // A bot's home trades ⋯ for its Items; the title still opens the menu, centred under it.
  const botItems = itemsOnPhone && routeBot ? routeBot : null
  const openMenu = () => {
    const expectedTabId = activeSessionTab?.id ?? null
    const scopeKey = mobileSessionHeaderMenuScopeKey(hostId, worktreeId)
    openAfterKeyboardDismiss(() => {
      if (expectedTabId !== null && activeSessionTabIdRef.current !== expectedTabId) {
        return
      }
      setHeaderMoreActionsTarget({ scopeKey, tabId: expectedTabId })
    })
  }
  const revealSidebar = useHostSidebarReveal()
  const topChrome = useTopChromeSpace()
  // Why: the first tap must reach the bar with the keyboard open instead of only dismissing it (#5106).
  const keepsKeyboard = useKeyboardPersistingTaps('handled')
  // The clock only re-reads agent states; with no tabs there is nothing to age.
  const now = useNow(60_000, controller.visibleTabs.length > 0)
  const tabs = useMobileSessionTabSummaries(
    controller,
    routeBot?.bot ?? null,
    now,
    controller.nativeChatController.nativeChatPreWorkAgent
  )
  usePublishTabSummaries(summaries, tabs)
  const active = tabs.find((row) => row.tab.id === activeSessionTabId)
  const parentTabId = active?.tab.type === 'terminal' ? active.tab.parentTabId : undefined
  const parentTab = parentTabId ? (tabs.find((row) => row.tab.id === parentTabId) ?? null) : null
  const isForkedActive = active ? isForkedChatTab(active.tab) : false
  const swipe = useMobileSessionTabSwipe(tabs, activeSessionTabId, controller.switchSessionTab)
  // On the web a drag's release also clicks the bar control it ended over; that click is the drag's.
  const press = (action: () => void) => () => {
    if (!swipe.tapIsDragEnd()) {
      action()
    }
  }
  const workspace = routeBot
    ? routeBot.bot.name
    : worktreeName || t('session.header.terminalTitle', 'Terminal')
  // A bot's place line says how it's doing (Paused, Working…), as its header always has.
  const place = routeBot && botStatus ? `${routeBot.bot.name} · ${botStatus.line}` : workspace
  const leading = (
    <View style={barStyles.glassCluster}>
      {revealSidebar ? (
        <AlmaGlassSurface borderRadius={20} intensity={28} style={barStyles.glassCircle}>
          <NavBarButton
            accessibilityLabel={t('session.header.showSidebar', 'Show sidebar')}
            icon={PanelLeftOpen}
            onPress={press(revealSidebar)}
          />
        </AlmaGlassSurface>
      ) : null}
      <AlmaGlassSurface borderRadius={20} intensity={28} style={barStyles.glassCircle}>
        <NavBarButton
          accessibilityLabel={t('session.header.backToWorktrees', 'Back to worktrees')}
          icon={ChevronLeft}
          onPress={press(requestLeaveSession)}
        />
      </AlmaGlassSurface>
    </View>
  )
  const titleInner = active ? (
    <MobileSessionTitleBlock
      ref={titleRef}
      title={active.title}
      forked={isForkedChatTab(active.tab)}
      subtitle={connectionIssue ? terminalSummary : place}
      subtitleLeading={
        routeBot ? (
          <MobileBotAvatar avatar={routeBot.avatar} size={13} />
        ) : (
          <Folder size={11.5} color={colors.textMuted} strokeWidth={2} />
        )
      }
      subtitleTrailing={<MobileSessionTabMark row={active} size={12.5} />}
      status={connectionIssue ? statusDot : null}
      accessibilityLabel={
        isForkedChatTab(active.tab) ? mobileForkAccessibleName(active.title, t) : active.title
      }
      onPress={press(openMenu)}
      showConnectionRetry={showConnectionRetry}
      onRetry={press(retry)}
      swipe={swipe}
    />
  ) : (
    <MobileSessionTitleBlock
      title={workspace}
      leading={routeBot ? <MobileBotAvatar avatar={routeBot.avatar} size={18} /> : undefined}
      subtitle={routeBot && botStatus && !connectionIssue ? botStatus.line : terminalSummary}
      status={connectionIssue ? statusDot : null}
      accessibilityLabel={workspace}
      showConnectionRetry={showConnectionRetry}
      onRetry={press(retry)}
    />
  )
  const title = (
    <AlmaGlassSurface borderRadius={22} intensity={28} style={barStyles.titlePill}>
      {titleInner}
    </AlmaGlassSurface>
  )
  function retry() {
    if (hostId && forceReconnectHost) {
      void forceReconnectHost(hostId)
    }
  }
  const trailing = (
    <View style={barStyles.glassCluster}>
      <AlmaGlassSurface borderRadius={20} intensity={28} style={barStyles.glassCircle}>
        {botItems ? (
          <NavBarButton
            icon={botItems.needsYou > 0 ? ItemsNeedYouIcon : ItemsIcon}
            active={activePanel === 'items'}
            accessibilityLabel={
              botItems.needsYou > 0
                ? t('session.header.itemsNeedYou', 'Items, {{count}} need you', {
                    count: botItems.needsYou
                  })
                : t('session.header.items', 'Items')
            }
            onPress={press(() =>
              activePanel === 'items' ? handlePanelTap('items') : openBotPanel({ tab: 'items' })
            )}
          />
        ) : (
          <NavBarButton
            ref={moreRef}
            accessibilityLabel={t('session.header.moreActions', 'More session actions')}
            icon={MoreHorizontal}
            onPress={press(openMenu)}
          />
        )}
      </AlmaGlassSurface>
    </View>
  )
  return (
    <View
      ref={topChrome.ref}
      pointerEvents={floating ? 'box-none' : 'auto'}
      style={floating ? barStyles.floatingHost : undefined}
      onLayout={(event) => {
        topChrome.onLayout()
        if (floating) {
          const next = Math.round(event.nativeEvent.layout.height)
          if (next > 0) {
            setMeasuredHeight((cur) => (Math.abs(cur - next) >= 2 ? next : cur))
          }
          onFloatingHeight?.(next)
        }
      }}
    >
      {floating ? (
        <MobileEdgeFade
          edge="top"
          size={Math.max(48, Math.round(measuredHeight * 0.78))}
          color={colors.chatCanvas}
          soft
        />
      ) : null}
      <GestureDetector gesture={swipe.gesture} touchAction="pan-y">
        <View ref={keepsKeyboard} pointerEvents={floating ? 'box-none' : 'auto'}>
          <SafeAreaView
            pointerEvents={floating ? 'box-none' : 'auto'}
            style={[
              floating ? barStyles.floatingChrome : styles.sessionChrome,
              topChrome.space && {
                paddingLeft: topChrome.space.left,
                paddingRight: topChrome.space.right,
                minHeight: topChrome.space.minHeight
              }
            ]}
            edges={topChrome.space ? [] : ['top']}
          >
            <View style={barStyles.row}>
              <View style={barStyles.sideLeft}>{leading}</View>
              <View style={barStyles.centerSlot}>{title}</View>
              <View style={barStyles.sideRight}>{trailing}</View>
            </View>
            {connectionIssue && terminalSummary ? (
              <View style={barStyles.subPillRow}>
                <AlmaGlassSurface borderRadius={radii.pill} intensity={28}>
                  <Pressable
                    disabled={!showConnectionRetry}
                    onPress={showConnectionRetry ? press(retry) : undefined}
                    accessibilityRole={showConnectionRetry ? 'button' : 'text'}
                    accessibilityLabel={terminalSummary}
                    style={({ pressed }) => [
                      barStyles.subPillPress,
                      showConnectionRetry && pressed && pressedStyle
                    ]}
                  >
                    {statusDot ? (
                      <StatusDot state={statusDot.state} verdict={statusDot.verdict} />
                    ) : null}
                    <Text
                      style={[barStyles.subPillText, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {terminalSummary}
                    </Text>
                  </Pressable>
                </AlmaGlassSurface>
              </View>
            ) : parentTab || isForkedActive ? (
              <View style={barStyles.subPillRow}>
                <AlmaGlassSurface borderRadius={radii.pill} intensity={28}>
                  <Pressable
                    onPress={press(() =>
                      parentTab ? controller.switchSessionTab(parentTab.tab) : sidebar.toggle()
                    )}
                    accessibilityRole="button"
                    accessibilityLabel={
                      parentTab
                        ? t('alma.session.dispatchedFrom', '由「{{title}}」派发', {
                            title: parentTab.title
                          })
                        : t('alma.session.forkedFromWorkspace', '分叉自「{{place}}」会话', {
                            place
                          })
                    }
                    style={({ pressed }) => [barStyles.subPillPress, pressed && pressedStyle]}
                  >
                    <CornerDownRight size={12.5} color={colors.textMuted} strokeWidth={2} />
                    <Text
                      style={[barStyles.subPillText, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {parentTab
                        ? t('alma.session.dispatchedFrom', '由「{{title}}」派发', {
                            title: parentTab.title
                          })
                        : t('alma.session.forkedFromWorkspace', '分叉自「{{place}}」会话', {
                            place
                          })}
                    </Text>
                    <ChevronRight size={12.5} color={colors.textMuted} strokeWidth={2} />
                  </Pressable>
                </AlmaGlassSurface>
              </View>
            ) : null}
            {showRefreshLine ? <NavBarRefreshLine /> : null}
          </SafeAreaView>
        </View>
      </GestureDetector>
      <MobileSessionHeaderMoreMenu
        controller={controller}
        anchorRef={botItems ? titleRef : moreRef}
        align={botItems ? 'center' : 'end'}
        onOpenTabs={press(sidebar.toggle)}
        tabCount={tabs.length}
      />
    </View>
  )
}

const barStyles = StyleSheet.create({
  floatingHost: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 },
  floatingChrome: { backgroundColor: 'transparent' },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: 4
  },
  sideLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    flexShrink: 0
  },
  centerSlot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  sideRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexShrink: 0
  },
  glassCluster: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  glassCircle: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  titlePill: {
    width: '86%',
    maxWidth: 230,
    paddingHorizontal: 13,
    paddingVertical: 3,
    minHeight: 42,
    justifyContent: 'center'
  },
  subPillRow: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: 6 },
  subPillPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    maxWidth: '90%'
  },
  subPillText: { fontSize: 12, lineHeight: 16, fontWeight: '500', flexShrink: 1 }
})
