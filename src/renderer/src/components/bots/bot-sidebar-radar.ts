import type { Translate } from '@/i18n/use-translate'
import { formatUiShortTimeAgo } from '@/i18n/short-time-ago'
import { chatFoldSummary } from '../../../../shared/bots/bot-chat-tree'
import type {
  BotSidebarChatTrailing,
  BotSidebarChatView
} from '../../../../shared/bots/bot-sidebar-tree'
import type { Worktree } from '../../../../shared/worktree/types'

/** Plan 1+4 Clean Mode radar predicate: omit Home Chat and idle branches; surface only live/needs-you branches. */
export function isRadarLiveBotChat(
  chatView: BotSidebarChatView<Worktree>,
  liveLineIds: ReadonlySet<string>
): boolean {
  if (chatView.chat.origin === 'home') {
    return false
  }
  if (chatView.chat.live === 'replying' || chatView.chat.live === 'needs-you') {
    return true
  }
  return chatView.lines.some((worktree) => liveLineIds.has(worktree.id))
}

/** An older chat's row with nothing under it: no fold, no workspace lines, its time at the edge. */
export function olderRowView(chatView: BotSidebarChatView<Worktree>): BotSidebarChatView<Worktree> {
  const at = chatView.chat.lastActiveAt
  return {
    ...chatView,
    foldable: false,
    open: false,
    lines: [],
    paging: null,
    trailing: at > 0 ? { kind: 'time', at } : null
  }
}

export function trailingText(
  t: Translate,
  trailing: BotSidebarChatTrailing | null,
  intlLocale: string
): string | null {
  return !trailing
    ? null
    : trailing.kind === 'summary'
      ? chatFoldSummary(t, trailing.counts)
      : formatUiShortTimeAgo(trailing.at, intlLocale)
}
