import React, { useMemo } from 'react'
import { Check, ChevronDown, Sparkles } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiShortTimeAgo } from '@/i18n/short-time-ago'
import { openBotHomeTab } from '@/lib/bot-catalog'
import { cn } from '@/lib/class-names'
import type { Bot } from '../../../../shared/bot-types'
import { botSidebarListedChats } from '../../../../shared/bots/bot-sidebar-chat-groups'
import { BotAvatar } from '@/components/bots/BotAvatar'
import { useBotOwnChatTree } from '@/components/bots/use-bot-chat-tree'
import { openBotSession } from '@/components/bots/bot-session-open'

/**
 * Porcelain Prism single-row header Bot breadcrumb + instant chat switcher dropdown.
 * Pairs with Plan 1+4 calm sidebar: idle side chats stay tucked away on the left,
 * while clicking `Bot / Chat ▾` switches between Home Chat and any side branch in one click.
 */
export function LanyBotBreadcrumbMenu({
  bot,
  activeChatTitle,
  activeSessionId
}: {
  bot: Bot
  activeChatTitle: string
  activeSessionId: string | null
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const tree = useBotOwnChatTree(bot)
  const listedChats = useMemo(() => botSidebarListedChats(tree.chats), [tree.chats])
  const homeChat = listedChats.find((chat) => chat.origin === 'home') ?? null
  const sideChats = useMemo(
    () => listedChats.filter((chat) => chat.origin !== 'home'),
    [listedChats]
  )
  const isHomeActive =
    homeChat !== null
      ? activeSessionId === homeChat.chatId
      : !sideChats.some((chat) => chat.chatId === activeSessionId)
  const homeLabel = t('bots.chats.home', '主聊天')
  const showChild = activeChatTitle.trim().length > 0 && activeChatTitle.trim() !== bot.name.trim()

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-lany-header-breadcrumb=""
          data-lany-bot-breadcrumb-menu=""
          className="flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-[13px] leading-none [-webkit-app-region:no-drag]"
        >
          <BotAvatar bot={bot} className="size-4.5 rounded-[5px] text-[10px]" />
          <span className="shrink-0 font-semibold tracking-tight text-foreground">{bot.name}</span>
          {showChild ? (
            <>
              <span aria-hidden className="shrink-0 text-muted-foreground/45">
                /
              </span>
              <span className="truncate font-normal text-muted-foreground">{activeChatTitle}</span>
            </>
          ) : null}
          {sideChats.length > 0 ? (
            <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-muted px-1 text-[10px] font-medium tabular-nums text-muted-foreground">
              {sideChats.length}
            </span>
          ) : null}
          <ChevronDown className="size-3 shrink-0 text-muted-foreground/70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="w-64 p-1.5"
        data-lany-bot-chat-switcher=""
      >
        <DropdownMenuLabel className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
          {t('lany.botHeader.mainChannel', '常驻记忆主线')}
        </DropdownMenuLabel>
        <DropdownMenuItem
          className="flex items-center gap-2 rounded-lg px-2 py-1.5"
          onSelect={() => {
            void openBotHomeTab(bot)
          }}
        >
          <Sparkles className="size-3.5 shrink-0 text-(--lany-cobalt,#2563eb)" />
          <span
            className={cn('min-w-0 flex-1 truncate text-[12.5px]', isHomeActive && 'font-medium')}
          >
            {homeLabel}
          </span>
          {homeChat?.live === 'replying' ? (
            <span className="size-1.5 shrink-0 rounded-full bg-(--lany-cobalt,#2563eb) shadow-[0_0_0_2.5px_var(--lany-cobalt-soft)]" />
          ) : null}
          {isHomeActive ? <Check className="size-3.5 shrink-0 text-foreground" /> : null}
        </DropdownMenuItem>
        {sideChats.length > 0 ? (
          <>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuLabel className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
              {t('lany.botHeader.branches', '分支对话 · {{count}}', { count: sideChats.length })}
            </DropdownMenuLabel>
            <div className="max-h-60 overflow-y-auto scrollbar-sleek">
              {sideChats.map((chat) => {
                const active = activeSessionId === chat.chatId
                const time =
                  chat.lastActiveAt > 0 ? formatUiShortTimeAgo(chat.lastActiveAt, intlLocale) : null
                const dotColor =
                  chat.live === 'needs-you'
                    ? 'bg-amber-500'
                    : chat.live === 'replying'
                      ? 'bg-(--lany-cobalt,#2563eb) shadow-[0_0_0_2.5px_var(--lany-cobalt-soft)]'
                      : active
                        ? 'bg-(--lany-cobalt,#2563eb)'
                        : 'bg-muted-foreground/35'
                return (
                  <DropdownMenuItem
                    key={chat.chatId}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5"
                    onSelect={() => openBotSession(bot, chat.chatId)}
                  >
                    <span className={cn('size-1.5 shrink-0 rounded-full', dotColor)} />
                    <span
                      className={cn(
                        'min-w-0 flex-1 truncate text-[12.5px]',
                        active && 'font-medium text-foreground'
                      )}
                    >
                      {chat.title}
                    </span>
                    {time ? (
                      <span className="shrink-0 text-[10.5px] tabular-nums text-muted-foreground">
                        {time}
                      </span>
                    ) : null}
                    {active ? <Check className="size-3.5 shrink-0 text-foreground" /> : null}
                  </DropdownMenuItem>
                )
              })}
            </div>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
