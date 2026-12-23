import type { CSSProperties } from 'react'
import { useMemo, useSyncExternalStore } from 'react'
import { isListedBotHost } from '@/lib/bot-hosts'
import { getRuntimeTargetHostId } from '@/runtime/rpc/targets/runtime-client-target'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import { useBotAvatarLook } from './bot-avatar-image'
import type { BotOutfitArt } from './bot-mascot-look'
import { botFallback } from '../../../../shared/bots/bot-avatar-fallback'
import { useNativeChatTabOwnerWorktreeId } from '../native-chat/pane/ownership/use-native-chat-tab-owner'
import type { NativeChatStructuredViewProps } from '../native-chat/native-chat-view-types'
import { readBots, subscribeToBotChanges, useBots, useBotsEnabled } from '@/lib/bot-catalog'
import { useAppStore } from '@/store'
import type { RuntimeClientTarget } from '../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { parseWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import { botOwnsChatSession } from '../../../../shared/bots/bot-chat-identity'
import { selectFolderWorkspaceOnHost } from '../../store/folder-workspaces/folder-workspace-record-index'

import type { Bot } from '../../../../shared/bot-types'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

/** Surface attributes & tint variable for 1-on-1 Bot conversational bubble styling. */
export function botDialogueSurfaceProps(bot: Pick<Bot, 'avatarColor'> | null): {
  'data-lany-bot-dialogue'?: 'dm'
  style?: CSSProperties
} {
  if (!bot) {
    return {}
  }
  const hue = bot.avatarColor && HEX_COLOR.test(bot.avatarColor) ? bot.avatarColor : null
  return {
    'data-lany-bot-dialogue': 'dm',
    ...(hue ? { style: { '--lany-bot-hue': hue } as CSSProperties } : {})
  }
}

/** Resolved avatar & vendor identity for a bot speaking inside a multi-bot group turn. */
export function useBotGroupTurnIdentity(
  hostId: ExecutionHostId,
  turn: {
    botId: string
    botName: string
    avatar?: string | null
    avatarColor?: string | null
    avatarOutfit?: Bot['avatarOutfit']
  }
): BotChatIdentity {
  const bots = useSyncExternalStore(subscribeToBotChanges, readBots, readBots)
  const agent = useMemo(
    () => bots.find((item) => item.id === turn.botId && item.hostId === hostId)?.agent,
    [bots, turn.botId, hostId]
  )
  const bot = useMemo(
    () => ({
      hostId,
      id: turn.botId,
      name: turn.botName,
      avatar: turn.avatar ?? null,
      avatarColor: turn.avatarColor ?? null,
      avatarOutfit: turn.avatarOutfit ?? null
    }),
    [hostId, turn.botId, turn.botName, turn.avatar, turn.avatarColor, turn.avatarOutfit]
  )
  const { src, outfit } = useBotAvatarLook(bot)
  const fallback = botFallback(bot)
  return useMemo<BotChatIdentity>(
    () => ({
      id: turn.botId,
      hostId,
      agent,
      avatar: turn.avatar ?? null,
      avatarColor: turn.avatarColor ?? null,
      avatarOutfit: turn.avatarOutfit ?? null,
      name: turn.botName,
      src,
      outfit,
      fallback,
      showName: true
    }),
    [
      turn.botId,
      hostId,
      agent,
      turn.avatar,
      turn.avatarColor,
      turn.avatarOutfit,
      turn.botName,
      src,
      outfit,
      fallback
    ]
  )
}

export type BotChatIdentity = {
  showName?: boolean
  id?: string
  hostId?: ExecutionHostId
  agent?: Bot['agent']
  avatar?: string | null
  avatarColor?: string | null
  avatarOutfit?: Bot['avatarOutfit']
  name: string
  src: string | null
  /** The outfit's art, drawn over `src`. */
  outfit?: BotOutfitArt | null
  fallback: string
}

// Reads nothing: no upload to load.
const NO_BOT_AVATAR: Parameters<typeof useBotAvatarLook>[0] = {
  id: '',
  hostId: LOCAL_EXECUTION_HOST_ID,
  avatar: null
}

/** The bot whose chat this is, from the catalog of the host that owns the session. */
export function useBotChatIdentity(
  workspaceId: string | null,
  sessionId: string | null,
  target: RuntimeClientTarget
) {
  const enabled = useBotsEnabled()
  const scope = parseWorkspaceKey(workspaceId ?? '')
  const folderId = scope?.type === 'folder' ? scope.folderWorkspaceId : null
  const hostId = getRuntimeTargetHostId(target)
  const listed = isListedBotHost(hostId)
  const workspace = useAppStore((state) =>
    listed && folderId ? selectFolderWorkspaceOnHost(state, folderId, hostId) : undefined
  )
  const bots = useBots(enabled && workspace !== undefined)
  return (
    bots.find(
      (bot) =>
        bot.hostId === hostId &&
        bot.folderWorkspaceId === workspace?.id &&
        botOwnsChatSession(bot, sessionId, workspace.externalConversations)
    ) ?? null
  )
}

export function useBotChatOwner(
  props: Pick<NativeChatStructuredViewProps, 'tabId' | 'sessionId' | 'target'>
) {
  const ownerWorktreeId = useNativeChatTabOwnerWorktreeId(props.tabId)
  const turnBot = useBotChatIdentity(ownerWorktreeId, props.sessionId, props.target)
  const { src, outfit } = useBotAvatarLook(turnBot ?? NO_BOT_AVATAR)
  // Keyed on what it shows, not the Bot object: a re-read bot is a new object, and a new identity here
  // would re-render every mounted row of the chat.
  const name = turnBot?.name ?? null
  const fallback = turnBot ? botFallback(turnBot) : null
  const id = turnBot?.id
  const hostId = turnBot?.hostId
  const agent = turnBot?.agent
  const avatar = turnBot?.avatar ?? null
  const avatarColor = turnBot?.avatarColor ?? null
  const avatarOutfit = turnBot?.avatarOutfit
  const identity = useMemo<BotChatIdentity | null>(
    () =>
      name !== null && fallback !== null
        ? { id, hostId, agent, avatar, avatarColor, avatarOutfit, name, src, outfit, fallback }
        : null,
    [id, hostId, agent, avatar, avatarColor, avatarOutfit, name, src, outfit, fallback]
  )
  return { ownerWorktreeId, turnBot: identity, bot: turnBot }
}
