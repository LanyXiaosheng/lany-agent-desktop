import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type HostInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Plus } from 'lucide-react-native'
import { AlmaGlassSurface } from '../../components/alma/AlmaGlassSurface'
import { StatusDot } from '../../components/feedback/StatusDot'
import { useNow } from '../../hooks/use-now'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing, type } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { MobileSessionController } from '../use-mobile-session-controller'
import type { MobileSessionTabSummary } from './mobile-session-tab-rows'
import { MobileSessionOtherWorkspaces } from './MobileSessionOtherWorkspaces'
import { MobileSessionSidebarPlaces } from './MobileSessionSidebarPlaces'
import { MobileSessionSidebarTabs } from './MobileSessionSidebarTabs'
import {
  useTabSummaries,
  type MobileSessionTabSummaryChannel
} from './use-mobile-session-tab-summaries'
import { SidebarFade } from './MobileSessionSidebarFade'
import {
  useMobileSessionKeepRunningOnClose,
  useMobileSessionTabStopConfirm,
  type MobileSessionTabStop
} from './MobileSessionTabStopConfirm'
import {
  computeSidebarRevealScrollY,
  isSidebarHeaderScrolled
} from './mobile-session-sidebar-scroll'
import type { MobileSessionSidebar as SidebarState } from './use-mobile-session-sidebar'

const PILL_HEIGHT = 48

/** The sidebar's contents: the workspace, its places, its tabs (what needs you first), other workspaces. */
export function MobileSessionSidebar({
  controller,
  sidebar,
  summaries,
  place,
  connectionIssue
}: {
  controller: MobileSessionController
  sidebar: SidebarState
  /** The top bar's tab summaries, read here rather than built twice. */
  summaries: MobileSessionTabSummaryChannel
  /** The branch or project, or what's wrong with the connection. */
  place: string
  connectionIssue: boolean
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const insets = useSafeAreaInsets()
  const tabs = useTabSummaries(summaries)
  // The sidebar's one clock: the Older fold and the other workspaces' times read it.
  const now = useNow(60_000)
  const {
    hostId,
    worktreeId,
    worktreeName,
    client,
    activeSessionTabId,
    switchSessionTab,
    handleCloseSessionTab,
    handleOpenNewTab,
    createTabBusy,
    connState,
    statusDot
  } = controller
  const stopConfirm = useMobileSessionTabStopConfirm(
    handleCloseSessionTab,
    tabs,
    activeSessionTabId
  )
  const pick = (tab: MobileSessionTabSummary['tab']) => {
    if (tab.id !== activeSessionTabId) {
      // The one tab switch that buzzes: the user picked it. Landing tabs, splits and links stay quiet.
      triggerSelection()
      switchSessionTab(tab)
    }
    if (!sidebar.docked) {
      sidebar.close()
    }
  }
  // Stable for the memoized tab list; each call runs this render's handlers.
  const latest = useRef({ pick, ask: stopConfirm.ask, close: handleCloseSessionTab })
  useEffect(() => {
    latest.current = { pick, ask: stopConfirm.ask, close: handleCloseSessionTab }
  })
  const onPick = useCallback((tab: MobileSessionTabSummary['tab']) => latest.current.pick(tab), [])
  const closeTab = useCallback<typeof handleCloseSessionTab>(
    (tab, closingTogether) => latest.current.close(tab, closingTogether),
    []
  )
  const keepsRunningOnClose = useMobileSessionKeepRunningOnClose(client, tabs)
  const onStopTabs = useCallback((stop: MobileSessionTabStop) => latest.current.ask(stop), [])
  const createDisabled = createTabBusy || connState !== 'connected'
  const pillBottom = insets.bottom + spacing.md
  // Opening on a long list shows the current tab: scrolled to a third of the way down, once.
  const scrollRef = useRef<ScrollViewInstance>(null)
  const contentRef = useRef<HostInstance>(null)
  const scrolledRef = useRef(false)
  const [scrolled, setScrolled] = useState(false)
  const syncScrolled = useCallback((offsetY: number) => {
    const next = isSidebarHeaderScrolled(offsetY)
    if (next !== scrolledRef.current) {
      scrolledRef.current = next
      setScrolled(next)
    }
  }, [])
  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      syncScrolled(event.nativeEvent.contentOffset.y)
    },
    [syncScrolled]
  )
  const frame = useRef({ height: 0, covered: 0 })
  frame.current.covered = pillBottom + PILL_HEIGHT + spacing.lg
  const revealed = useRef(false)
  const revealCurrent = useCallback(
    (row: HostInstance) => {
      if (revealed.current) {
        return
      }
      revealed.current = true
      // A frame later, so the folds above it have their heights.
      requestAnimationFrame(() => {
        const content = contentRef.current
        if (content === null) {
          return
        }
        row.measureLayout(content, (_x, y, _width, height) => {
          const { height: viewport, covered } = frame.current
          const targetY = computeSidebarRevealScrollY({
            rowY: y,
            rowHeight: height,
            viewportHeight: viewport,
            coveredBottom: covered
          })
          if (targetY === null) {
            return
          }
          scrollRef.current?.scrollTo({ y: targetY, animated: false })
          syncScrolled(targetY)
        })
      })
    },
    [syncScrolled]
  )
  return (
    <View style={styles.panel}>
      <View
        style={[
          styles.header,
          scrolled && styles.headerScrolled,
          { paddingTop: insets.top + spacing.md }
        ]}
      >
        <Text style={styles.titleText} numberOfLines={2} accessibilityRole="header">
          {worktreeName || t('session.header.terminalTitle', 'Terminal')}
        </Text>
        <View style={styles.placeRow}>
          {connectionIssue ? (
            <StatusDot state={statusDot.state} verdict={statusDot.verdict} />
          ) : null}
          <Text style={styles.placeText} numberOfLines={1}>
            {place}
          </Text>
        </View>
      </View>
      <ScrollView
        ref={scrollRef}
        onLayout={(event) => {
          frame.current.height = event.nativeEvent.layout.height
        }}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: pillBottom + PILL_HEIGHT + spacing.lg
          }
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View ref={contentRef}>
          <MobileSessionSidebarPlaces controller={controller} sidebar={sidebar} />
          <MobileSessionSidebarTabs
            activeSessionTabId={activeSessionTabId}
            handleCloseSessionTab={closeTab}
            tabs={tabs}
            now={now}
            frozen={!sidebar.docked}
            onPick={onPick}
            onStopTabs={onStopTabs}
            keepsRunningOnClose={keepsRunningOnClose}
            onCurrentLayout={revealCurrent}
          />
          <MobileSessionOtherWorkspaces
            hostId={hostId}
            worktreeId={worktreeId}
            now={now}
            sidebar={sidebar}
          />
        </View>
      </ScrollView>
      <SidebarFade height={pillBottom + PILL_HEIGHT + spacing.xl} />
      <View style={[styles.pillAnchor, { bottom: pillBottom }]}>
        <AlmaGlassSurface borderRadius={radii.pill} strong style={styles.pillGlass}>
          <Pressable
            disabled={createDisabled}
            onPress={() => {
              if (!sidebar.docked) {
                sidebar.close()
              }
              handleOpenNewTab()
            }}
            accessibilityRole="button"
            accessibilityState={{ disabled: createDisabled }}
            style={({ pressed }) => [
              styles.pill,
              pressed && styles.pillPressed,
              createDisabled && styles.pillDisabled
            ]}
          >
            <Plus size={17} color={colors.textPrimary} strokeWidth={1.9} />
            <Text style={styles.pillText}>{t('session.sheets.newTab', 'New tab')}</Text>
          </Pressable>
        </AlmaGlassSurface>
      </View>
      {stopConfirm.confirm}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors, scheme) => ({
  panel: {
    flex: 1,
    backgroundColor: scheme === 'dark' ? colors.bgPanel : colors.groupedPage
  },
  content: { paddingHorizontal: spacing.md },
  header: {
    paddingHorizontal: spacing.md + 4,
    paddingBottom: spacing.sm,
    gap: spacing.xxs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent'
  },
  headerScrolled: { borderBottomColor: colors.separator },
  titleText: { ...type.detailTitle, color: colors.textPrimary },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xsm, minWidth: 0 },
  placeText: { fontSize: 13, lineHeight: 18, flexShrink: 1, color: colors.textMuted },
  pillAnchor: { position: 'absolute', right: spacing.md },
  pillGlass: { alignSelf: 'flex-end' },
  pill: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16
  },
  pillPressed: { opacity: feedback.pressedOpacity },
  pillDisabled: { opacity: feedback.disabledOpacity },
  pillText: { fontSize: 14.5, lineHeight: 19, fontWeight: '600', color: colors.textPrimary }
}))
