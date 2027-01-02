import { useFocusEffect } from 'expo-router'
import { Settings } from 'lucide-react-native'
import { useCallback, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, BackHandler, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { useOpenMobileAccounts } from '../accounts/use-open-mobile-accounts'
import { AlmaGlassCircleButton } from '../components/alma/AlmaFloatingChrome'
import { triggerError, triggerMediumImpact } from '../platform/haptics/haptics'
import { useMobileDictationClearance } from '../dictation/mobile-dictation-host-context'
import { useAgentListRowActions } from '../agents/use-agent-list-row-actions'
import { useOpenMobileTasks } from '../tasks/use-open-mobile-tasks'
import { useOpenMobileAutomations } from '../automations/use-open-mobile-automations'
import { useResponsiveLayout } from '../layout/responsive-layout'
import { spacing } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import {
  useDisconnectHostClient,
  useForceReconnect,
  useForgetHostClient
} from '../transport/connection/host-client-hooks'
import { removeHostAndCloseClient } from '../host-catalog/host-removal-lifecycle'
import { loadHostCatalog } from '../host-catalog/host-store'
import type { HostCatalogEntry, HostProfile } from '../host-catalog/host-profile'
import { useOpenMobileHostEdit } from '../host-screen/identity/use-open-mobile-host-edit'
import { newWorkspaceOverlayHref } from '../new-workspace/new-workspace-overlay-route'
import { handOffPastedPairingCode } from '../pairing/pasted-pairing-code'
import { useMobileHomeData } from './use-mobile-home-data'
import { useHomeSparePage } from './use-home-spare-page'
import { MobileHomeEmptyState } from './MobileHomeEmptyState'
import { HomeNewBotSheet } from './bots/HomeNewBotSheet'
import { homeNewBotComputers, type HomeBotRow } from './bots/home-bot-rows'
import { botGroupRouteHref } from '../bots/bot-group-room-host'
import { useOpenBotHome } from '../bots/use-open-bot-home'
import { HomeTabPane } from './tabs/MobileHomeTabBar'
import { AlmaHomeHostModals } from './alma/AlmaHomeHostModals'
import { AlmaListsHub, type AlmaListsTab } from './alma/AlmaListsHub'
import { AlmaPersonalHome, type AlmaPersonalMode } from './alma/AlmaPersonalHome'
import { useAlmaActiveHost } from './alma/alma-active-host-store'
import { useAlmaPrimaryBot, type AlmaBotRow } from './alma/use-alma-primary-bot'

type AlmaHomeSurface = 'personal' | 'lists'

export function MobileHomeScreen() {
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  const { isWideLayout, contentMaxWidth } = useResponsiveLayout()
  const data = useMobileHomeData()
  useHomeSparePage(data.hostCatalogLoaded ? data.sortedHosts.map((host) => host.id) : [])
  const openMobileHostEdit = useOpenMobileHostEdit()
  const openMobileTasks = useOpenMobileTasks()
  const openMobileAutomations = useOpenMobileAutomations()
  const openMobileAccounts = useOpenMobileAccounts()
  const disconnectHostClient = useDisconnectHostClient()
  const forgetHostClient = useForgetHostClient()
  const queryClient = useQueryClient()
  const forceReconnectHost = useForceReconnect()

  const [actionTarget, setActionTarget] = useState<HostProfile | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<{ id: string; name: string } | null>(null)
  const [surface, setSurface] = useState<AlmaHomeSurface>('personal')
  const [listsMounted, setListsMounted] = useState(false)
  const [personalMode, setPersonalMode] = useState<AlmaPersonalMode>('chat')
  const [visitedPersonalModes, setVisitedPersonalModes] = useState<ReadonlySet<AlmaPersonalMode>>(
    () => new Set(['chat'])
  )
  const [listsTab, setListsTab] = useState<AlmaListsTab>('feed')
  const [visitedListsTabs, setVisitedListsTabs] = useState<ReadonlySet<AlmaListsTab>>(
    () => new Set(['feed'])
  )
  const [newBotOpen, setNewBotOpen] = useState(false)
  const openBotHome = useOpenBotHome({ standalone: true })
  const [agentsBarHeight, setAgentsBarHeight] = useState(0)
  const [botsBarHeight, setBotsBarHeight] = useState(0)
  const [feedBarHeight, setFeedBarHeight] = useState(0)
  const [focused, setFocused] = useState(true)

  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      return () => setFocused(false)
    }, [])
  )

  const bottomCovered =
    surface === 'lists'
      ? listsTab === 'feed'
        ? data.hostCatalog.length
          ? feedBarHeight
          : 0
        : listsTab === 'agents'
          ? agentsBarHeight
          : listsTab === 'bots'
            ? botsBarHeight
            : 0
      : 0

  useMobileDictationClearance(focused ? bottomCovered : 0)
  const agentActions = useAgentListRowActions(
    bottomCovered,
    data.sortedHosts,
    data.applyAgentActivity
  )

  const { selectedHostId, setSelectedHostId } = useAlmaActiveHost(data.sortedHosts)
  const { primaryBot, botRows, selectBot } = useAlmaPrimaryBot(data.bots.rows)

  const selectPersonalMode = useCallback((next: AlmaPersonalMode) => {
    setPersonalMode(next)
    setVisitedPersonalModes((visited) =>
      visited.has(next) ? visited : new Set([...visited, next])
    )
  }, [])

  const selectListsTab = useCallback((next: AlmaListsTab) => {
    setListsTab(next)
    setVisitedListsTabs((visited) => (visited.has(next) ? visited : new Set([...visited, next])))
  }, [])

  const openLists = useCallback(
    (initialTab?: AlmaListsTab) => {
      if (initialTab) {
        selectListsTab(initialTab)
      }
      setListsMounted(true)
      setSurface('lists')
    },
    [selectListsTab]
  )

  const pickBotForChat = useCallback(
    (row: AlmaBotRow) => {
      selectBot(row)
      selectPersonalMode('chat')
      setSurface('personal')
    },
    [selectBot, selectPersonalMode]
  )

  const backToPersonal = useCallback(() => {
    setSurface('personal')
  }, [])

  // Android hardware Back returns Lists Hub -> Personal Home, and Today/Routines -> Chat.
  useFocusEffect(
    useCallback(() => {
      if (surface === 'personal' && personalMode === 'chat') {
        return undefined
      }
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (surface === 'lists') {
          setSurface('personal')
          return true
        }
        if (personalMode !== 'chat') {
          selectPersonalMode('chat')
          return true
        }
        return false
      })
      return () => subscription.remove()
    }, [personalMode, selectPersonalMode, surface])
  )

  const { router, setHostCatalog } = data

  const openHost = useCallback(
    (host: HostCatalogEntry) => {
      if (host.credentialStatus === 'missing') {
        router.push('/pair-scan')
      } else if (host.credentialStatus === 'temporarily-unavailable') {
        void loadHostCatalog()
          .then(setHostCatalog)
          .catch(() =>
            Alert.alert(
              t('home.screen.pairingCheckFailed', 'Could not check pairing'),
              t('home.screen.tryAgain', 'Please try again.')
            )
          )
      } else {
        router.push(`/h/${host.id}`)
      }
    },
    [router, setHostCatalog, t]
  )

  const openHostActions = useCallback((host: HostCatalogEntry) => {
    triggerMediumImpact()
    if (host.profile) {
      setActionTarget(host.profile)
    } else {
      setConfirmRemove(host)
    }
  }, [])

  const openTasks = useCallback((hostId: string) => openMobileTasks(hostId), [openMobileTasks])
  const openAutomations = useCallback(
    (hostId: string) => openMobileAutomations(hostId),
    [openMobileAutomations]
  )
  const createAutomation = useCallback(
    (hostId: string) => openMobileAutomations(hostId, { create: true }),
    [openMobileAutomations]
  )
  const reconnectHost = useCallback(
    (hostId: string) => {
      void forceReconnectHost?.(hostId)
    },
    [forceReconnectHost]
  )

  async function handleRemove(): Promise<void> {
    if (!confirmRemove) {
      return
    }
    const host = confirmRemove
    try {
      await removeHostAndCloseClient(host.id, forgetHostClient, queryClient)
      setConfirmRemove(null)
      data.setHostCatalog(await loadHostCatalog())
    } catch {
      setConfirmRemove(host)
      triggerError()
      Alert.alert(
        t('home.screen.removeComputerFailed', 'Couldn’t remove computer'),
        t('home.screen.tryAgain', 'Please try again.')
      )
    }
  }

  const pairDesktop = useCallback(() => router.push('/pair-scan'), [router])
  const pastePairingCode = useCallback(
    (code: string) => {
      handOffPastedPairingCode(code)
      router.push('/pair-scan')
    },
    [router]
  )
  const openSettings = useCallback(() => router.push('/settings'), [router])
  const openBot = useCallback(
    (row: HomeBotRow, paneKey?: string) =>
      row.kind === 'shared'
        ? router.push(
            `/h/${encodeURIComponent(row.pairedHostId)}/shared/${encodeURIComponent(row.environmentId)}`
          )
        : row.offline
          ? Alert.alert(
              t('bots.list.cantReach', 'Can’t reach {{host}}. Its bots show when it’s back.', {
                host: row.hostLabel
              })
            )
          : row.kind === 'bot'
            ? openBotHome(row, row.bot, paneKey ? { paneKey } : undefined)
            : router.push(botGroupRouteHref(row.pairedHostId, row.group.id, row.executionHost)),
    [openBotHome, router, t]
  )

  const { bots, allClients } = data
  const canCreateBot = useMemo(
    () =>
      homeNewBotComputers(bots, t).some((computer) => computer.refusal === undefined) ||
      data.sortedHosts.length > 0,
    [bots, data.sortedHosts.length, t]
  )
  const openNewBot = useCallback(() => setNewBotOpen(true), [])
  const clientOf = useCallback(
    (pairedHostId: string) =>
      allClients.find((entry) => entry.hostId === pairedHostId)?.client ?? null,
    [allClients]
  )

  const newWorkspace = useCallback(
    () => router.push(newWorkspaceOverlayHref(data.connectedHosts.map((host) => host.id))),
    [data.connectedHosts, router]
  )

  const unpaired = data.hostCatalogLoaded && data.hostCatalog.length === 0
  const isPersonalChatBg = !unpaired && surface === 'personal' && personalMode === 'chat'

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaView
        style={[styles.container, isPersonalChatBg && styles.chatContainer]}
        edges={['top']}
      >
        {unpaired ? (
          <View style={styles.fill}>
            <View style={styles.unpairedTopBar}>
              <AlmaGlassCircleButton
                icon={Settings}
                accessibilityLabel={t('common.settings', 'Settings')}
                onPress={openSettings}
              />
            </View>
            <MobileHomeEmptyState
              contentMaxWidth={contentMaxWidth}
              isWideLayout={isWideLayout}
              onScanCode={pairDesktop}
              onPasteCode={pastePairingCode}
            />
          </View>
        ) : (
          <View style={styles.fill}>
            <HomeTabPane
              visible={surface === 'personal'}
              spinnerActive={focused && surface === 'personal'}
            >
              <AlmaPersonalHome
                data={data}
                active={focused && surface === 'personal'}
                mode={personalMode}
                onModeChange={selectPersonalMode}
                visitedModes={visitedPersonalModes}
                selectedHostId={selectedHostId}
                primaryBot={primaryBot}
                botRows={botRows}
                onSelectBot={selectBot}
                agentHandlers={agentActions.handlers}
                onOpenLists={openLists}
                onOpenBot={openBot}
                onOpenSettings={openSettings}
                onOpenAutomations={openAutomations}
                onCreateAutomation={createAutomation}
                onReconnectHost={reconnectHost}
                onNewBot={canCreateBot ? openNewBot : undefined}
              />
            </HomeTabPane>
            {listsMounted ? (
              <HomeTabPane
                visible={surface === 'lists'}
                spinnerActive={focused && surface === 'lists'}
              >
                <AlmaListsHub
                  data={data}
                  active={focused && surface === 'lists'}
                  tab={listsTab}
                  visitedTabs={visitedListsTabs}
                  selectedHostId={selectedHostId}
                  onSelectHostId={setSelectedHostId}
                  onReconnectHost={reconnectHost}
                  primaryBot={primaryBot}
                  botRows={botRows}
                  onPickBotForChat={pickBotForChat}
                  onSelectTab={selectListsTab}
                  onBack={backToPersonal}
                  agentHandlers={agentActions.handlers}
                  onOpenBot={openBot}
                  onOpenHost={openHost}
                  onOpenHostActions={openHostActions}
                  onPairDesktop={pairDesktop}
                  onPastePairingCode={pastePairingCode}
                  onOpenTasks={openTasks}
                  onOpenSettings={openSettings}
                  onOpenAccounts={openMobileAccounts}
                  onNewWorkspace={data.connectedHosts.length > 0 ? newWorkspace : undefined}
                  onNewBot={canCreateBot ? openNewBot : undefined}
                  feedBarHeight={feedBarHeight}
                  onFeedBarHeightChange={setFeedBarHeight}
                  onAgentsBarHeightChange={setAgentsBarHeight}
                  onBotsBarHeightChange={setBotsBarHeight}
                />
              </HomeTabPane>
            ) : null}
          </View>
        )}

        {agentActions.sheet}
        <HomeNewBotSheet
          visible={newBotOpen}
          bots={bots}
          clientOf={clientOf}
          onClose={() => setNewBotOpen(false)}
        />
        <AlmaHomeHostModals
          data={data}
          actionTarget={actionTarget}
          confirmRemove={confirmRemove}
          onCloseActionTarget={() => setActionTarget(null)}
          onReconnectHost={reconnectHost}
          onDisconnectHost={disconnectHostClient}
          onEditHost={openMobileHostEdit}
          onRequestRemoveHost={(host) => setConfirmRemove(host)}
          onConfirmRemove={() => void handleRemove()}
          onCancelRemove={() => setConfirmRemove(null)}
        />
      </SafeAreaView>
    </GestureHandlerRootView>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  container: { flex: 1, backgroundColor: colors.groupedPage },
  chatContainer: { backgroundColor: colors.chatCanvas },
  fill: { flex: 1 },
  unpairedTopBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs
  }
}))
