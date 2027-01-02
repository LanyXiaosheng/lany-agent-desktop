import Constants from 'expo-constants'
import { useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isStructuredAgentId } from '../../../../src/shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle-encoding'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../src/shared/execution-host/execution-host'
import { mobileBotAvatarSource } from '../../bots/host-bot-row-facts'
import { botHomeWorktreeId, ensureBotHomeChat } from '../../bots/host-bots-read'
import { botPlaceClient } from '../../bots/use-open-bot-home'
import { TransientToast, useTransientToast } from '../../components/feedback/TransientToast'
import { HostProtocolGate } from '../../components/host-connection/HostProtocolGate'
import { useMobileSessionImageAttachments } from '../../files/attachments/use-mobile-session-image-attachments'
import { triggerError, triggerSelection } from '../../platform/haptics/haptics'
import { MobileNativeChatOverlay } from '../../session/native-chat/MobileNativeChatOverlayVisibility'
import { structuredAgentSessionHostSupport } from '../../session/native-chat/agent-session/mobile-structured-agent-session-host-support'
import { useMobileNativeChatStructuredComposer } from '../../session/native-chat/composer/commands/use-mobile-native-chat-structured-composer'
import { useMobileNativeChatSendError } from '../../session/native-chat/composer/delivery/use-mobile-native-chat-send-error'
import { mobileNativeChatScopeKey } from '../../session/native-chat/conversation/mobile-native-chat-scope-key'
import { AlmaSessionWorkspaceContext } from '../../session/alma-session-workspace-context'
import { AlmaPersonalImModeContext } from '../../session/native-chat/alma-personal-im-context'
import {
  MobileNativeChatBotIdentityContext,
  MobileNativeChatInBotChatContext,
  type MobileNativeChatBotIdentity
} from '../../session/native-chat/mobile-native-chat-bot-identity'
import { useMobileNativeChatController } from '../../session/native-chat/use-mobile-native-chat-controller'
import { useMobileSendCompletionGeneration } from '../../session/use-mobile-send-completion-generation'
import { DEFAULT_LINK_OPEN_MODE, loadLinkOpenMode } from '../../storage/preferences'
import { useMobileSessionKeyboardLift } from '../../terminal/session/input-controls/use-mobile-session-keyboard-lift'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import type { ConnectionState } from '../../transport/connection/connection-state'
import {
  readRuntimeStatusProbe,
  startRuntimeStatusProbe
} from '../../transport/connection/runtime-status-probe'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import type { MobileHomeData } from '../use-mobile-home-data'
import {
  AlmaPersonalBotPendingState,
  AlmaPersonalNoBotsState,
  AlmaPersonalWakingState
} from './AlmaPersonalBotStates'
import type { AlmaBotRow } from './use-alma-primary-bot'

const noop = () => {}
const noTerminal = async () => false
const noConnection = async () => null

type Props = {
  data: MobileHomeData
  primaryBot: AlmaBotRow | null
  active: boolean
  headerInset?: number
  onOpenLists: () => void
  onNewBot?: () => void
  onReconnectHost: (hostId: string) => void
  onOpenFullBot: (row: AlmaBotRow) => void
}

/**
 * Live interactive 1-on-1 Bot chat embedded directly in Alma Personal Home.
 * Resolves the bot's Home Chat session and mounts Lany's full native chat controller inline.
 */
export function AlmaPersonalBotChat({
  data,
  primaryBot,
  active,
  headerInset = 0,
  onOpenLists,
  onNewBot,
  onReconnectHost,
  onOpenFullBot
}: Props) {
  const pairedClient = useMemo(() => {
    if (!primaryBot) {
      return null
    }
    return data.allClients.find((entry) => entry.hostId === primaryBot.pairedHostId)?.client ?? null
  }, [data.allClients, primaryBot])

  const scopedClient = useMemo(
    () => (pairedClient && primaryBot ? botPlaceClient(pairedClient, primaryBot) : null),
    [pairedClient, primaryBot]
  )

  const connState: ConnectionState = primaryBot
    ? (data.hostStates[primaryBot.pairedHostId] ?? 'disconnected')
    : 'disconnected'

  const [ensuredSession, setEnsuredSession] = useState<{
    botKey: string
    sessionId: string
  } | null>(null)
  const [capabilities, setCapabilities] = useState<readonly string[] | null>(() =>
    pairedClient ? (readRuntimeStatusProbe(pairedClient)?.capabilities ?? null) : null
  )

  useEffect(() => {
    if (!pairedClient || connState !== 'connected') {
      return undefined
    }
    const existing = readRuntimeStatusProbe(pairedClient)?.capabilities ?? null
    if (existing) {
      setCapabilities(existing)
      return undefined
    }
    return startRuntimeStatusProbe(pairedClient, (status) => {
      if (status?.capabilities) {
        setCapabilities(status.capabilities)
      }
    })
  }, [pairedClient, connState])

  const directSessionId = primaryBot?.bot.chatSessionId ?? null
  const sessionId =
    directSessionId ??
    (primaryBot && ensuredSession?.botKey === primaryBot.key ? ensuredSession.sessionId : null)

  useEffect(() => {
    if (!active || !primaryBot || directSessionId || !scopedClient || connState !== 'connected') {
      return undefined
    }
    let cancelled = false
    void ensureBotHomeChat(scopedClient, primaryBot.bot.id).then((result) => {
      if (!cancelled && result.sessionId) {
        setEnsuredSession({ botKey: primaryBot.key, sessionId: result.sessionId })
      }
    })
    return () => {
      cancelled = true
    }
  }, [active, primaryBot, directSessionId, scopedClient, connState])

  if (!data.hostCatalogLoaded || (!data.bots.firstListed && !primaryBot)) {
    return <AlmaPersonalWakingState />
  }
  if (!primaryBot) {
    const offlineHost = data.sortedHosts.find((host) => data.hostStates[host.id] !== 'connected')
    return (
      <AlmaPersonalNoBotsState
        offlineHostName={offlineHost?.name ?? null}
        onNewBot={onNewBot}
        onReconnectHost={offlineHost ? () => onReconnectHost(offlineHost.id) : undefined}
        onOpenLists={onOpenLists}
      />
    )
  }
  if (!sessionId) {
    return (
      <AlmaPersonalBotPendingState
        botRow={primaryBot}
        isOffline={primaryBot.offline === true || connState !== 'connected'}
        onReconnectHost={onReconnectHost}
        onOpenFullBot={onOpenFullBot}
      />
    )
  }

  return (
    <HostProtocolGate hostId={primaryBot.pairedHostId}>
      <AlmaPersonalBotChatActive
        key={`${primaryBot.key}:${sessionId}`}
        botRow={primaryBot}
        sessionId={sessionId}
        client={scopedClient}
        pairedHostClient={pairedClient}
        connState={connState}
        capabilities={capabilities}
        active={active}
        headerInset={headerInset}
      />
    </HostProtocolGate>
  )
}

function AlmaPersonalBotChatActive({
  botRow,
  sessionId,
  client,
  pairedHostClient,
  connState,
  capabilities,
  active,
  headerInset
}: {
  botRow: AlmaBotRow
  sessionId: string
  client: RpcClient | null
  pairedHostClient: RpcClient | null
  connState: ConnectionState
  capabilities: readonly string[] | null
  active: boolean
  headerInset: number
}) {
  const styles = useThemedStyles(stylesSheet)
  const insets = useSafeAreaInsets()
  const { message: toast, showToast } = useTransientToast()
  const worktreeId = botHomeWorktreeId(botRow.bot)
  const tabId = `agent-session:${sessionId}`
  const agent = isStructuredAgentId(botRow.bot.agent) ? botRow.bot.agent : 'claude'
  const tab = useMemo(
    () => ({
      type: 'agent-session' as const,
      id: tabId,
      title: botRow.title,
      sessionId,
      agent,
      isActive: true
    }),
    [tabId, botRow.title, sessionId, agent]
  )
  const scopeKey = mobileNativeChatScopeKey(botRow.pairedHostId, worktreeId, tabId)
  const sendError = useMobileNativeChatSendError({ scopeKey, showToast })
  const terminalRef = useRef<string | null>(null)
  const deviceTokenRef = useRef<string | null>(null)
  const tabIdRef = useRef<string | null>(tabId)
  useEffect(() => {
    tabIdRef.current = tabId
  }, [tabId])

  const hostSupport = useMemo(
    () => (capabilities ? structuredAgentSessionHostSupport(capabilities) : null),
    [capabilities]
  )

  const controller = useMobileNativeChatController({
    botChat: true,
    client,
    pairedHostClient,
    hostId: botRow.pairedHostId,
    worktreeId,
    activeSessionTab: tab,
    activeSessionTabId: tabId,
    activeHandleRef: terminalRef,
    deviceTokenRef,
    nativeChatTranscriptIsLocalReadable: false,
    nativeChatInputLeaseReady: false,
    connState,
    agentSessionHostSupport: hostSupport,
    hostCapabilities: capabilities,
    hostAppVersion: pairedHostClient
      ? (readRuntimeStatusProbe(pairedHostClient)?.appVersion ?? null)
      : null,
    clientAppVersion: Constants.expoConfig?.version ?? null,
    onSendError: sendError.show,
    onQueuedEditNotice: showToast,
    onSendResolved: sendError.clear
  })
  sendError.bannerMountedRef.current = active && controller.showNativeChat
  sendError.keepWhile(controller.nativeChatCommandRefusalCauses)

  const getSendCompletionGeneration = useMobileSendCompletionGeneration({
    onBlur: noop,
    surfaceKey: scopeKey ?? tabId
  })

  const { nativeChatImages: images, nativeChatFiles: files } = useMobileSessionImageAttachments({
    client,
    agent,
    activeHandle: null,
    activeHandleRef: terminalRef,
    activeTabId: tabId,
    activeTabIdRef: tabIdRef,
    canSend: false,
    connState,
    deviceTokenRef,
    nativeChatScopeKey: scopeKey,
    nativeChatInputLeaseReady: false,
    nativeChatAgentConfirmed: true,
    getActiveWorktreeConnectionId: noConnection,
    beforeTerminalSend: noTerminal,
    nativeChatBaseSend: controller.handleNativeChatSendWithOutcome,
    structuredNativeChat: true,
    nativeChatSessionId: sessionId,
    readSeededLaunchDraft: controller.readSeededLaunchDraft,
    showToast,
    onNativeChatSendError: sendError.show,
    onUploadStart: triggerSelection,
    onError: triggerError
  })

  const structuredComposer = useMobileNativeChatStructuredComposer({
    structured: true,
    sessionCommands: controller.nativeChatSessionCommands,
    acceptsFiles: hostSupport?.phoneAttachments === true,
    conversationCommands: controller.nativeChatSessionOptions?.controller.conversationCommands,
    compactInstructions: controller.nativeChatSessionOptions?.controller.compactInstructions,
    files,
    threadGoal: controller.nativeChatThreadGoal,
    mcpPanel: controller.nativeChatMcpPanel,
    accountUsage: controller.nativeChatAccountUsage,
    onCommandNotice: sendError.show
  })

  const [linkOpenMode, setLinkOpenMode] = useState(DEFAULT_LINK_OPEN_MODE)
  useEffect(() => {
    void loadLinkOpenMode().then(setLinkOpenMode)
  }, [])

  const keyboardLift = useMobileSessionKeyboardLift(insets.bottom)
  const botIdentity = useMemo<MobileNativeChatBotIdentity>(
    () => ({
      botId: botRow.bot.id,
      sessionId,
      name: botRow.title,
      avatar: mobileBotAvatarSource(botRow.bot, botRow.computerKey),
      cancelledWaits: botRow.bot.cancelledWaits
    }),
    [botRow, sessionId]
  )

  const inputLockReason =
    connState === 'connected' ? null : botRow.offline ? 'unreachable' : 'disconnected'

  const workspaceContext = useMemo(
    () => ({
      workspaceName: '',
      tabCount: 0,
      isBotChat: true,
      headerInset,
      onOpenTabs: noop
    }),
    [headerInset]
  )

  return (
    <View style={styles.chatCanvas}>
      <AlmaSessionWorkspaceContext.Provider value={workspaceContext}>
        <AlmaPersonalImModeContext.Provider value={true}>
          <MobileNativeChatInBotChatContext.Provider value={true}>
            <MobileNativeChatBotIdentityContext.Provider value={botIdentity}>
              <MobileNativeChatOverlay
                controller={controller}
                imageSource={client ? { client, worktreeId } : undefined}
                hostId={botRow.pairedHostId}
                executionHost={
                  botRow.executionHost === LOCAL_EXECUTION_HOST_ID
                    ? undefined
                    : botRow.executionHost
                }
                worktreePath={null}
                connState={connState}
                activeSessionTabId={tabId}
                onOpenFile={noop}
                images={images}
                structuredComposer={structuredComposer}
                onMicPress={undefined}
                micActive={false}
                micStarting={false}
                micProcessing={false}
                dictationMode={undefined}
                onMicPressIn={noop}
                onMicPressOut={noop}
                inputLockReason={inputLockReason}
                sendErrorMessage={sendError.message}
                onClearSendError={sendError.clear}
                sendSurfaceId={scopeKey ?? tabId}
                sessionId={sessionId}
                getSendCompletionGeneration={getSendCompletionGeneration}
                keyboardInset={keyboardLift}
                hostName={botRow.hostLabel || null}
                linkOpenMode={linkOpenMode}
                onRunInTerminal={noop}
                onToast={showToast}
              />
            </MobileNativeChatBotIdentityContext.Provider>
          </MobileNativeChatInBotChatContext.Provider>
        </AlmaPersonalImModeContext.Provider>
      </AlmaSessionWorkspaceContext.Provider>
      <TransientToast message={toast} bottomInset={insets.bottom + 80} />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  chatCanvas: {
    flex: 1,
    backgroundColor: colors.chatCanvas
  }
}))
