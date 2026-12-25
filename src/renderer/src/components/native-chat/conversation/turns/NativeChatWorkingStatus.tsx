import type { BotChatIdentity } from '../../../bots/use-bot-chat-identity'
import { BotAvatarTile } from '../../../bots/BotAvatar'
import { LanySigilAvatar } from '../../../bots/LanySigilAvatar'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { parseBotAvatar } from '../../../../../../shared/bot-avatar'
import type { ReactNode } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { useLanyPreferences } from '@/lib/lany-preferences'
import { cn } from '@/lib/class-names'
import {
  describeNativeChatTurnStatus,
  NATIVE_CHAT_TURN_STATUS_COPY
} from '../../../../../../shared/native-chat/transcript/turns/native-chat-turn-status'
import type { AgentTurnOutcome } from '../../../../../../shared/agent-status/lifecycle/agent-turn-outcome'
import { useNativeChatElapsedSeconds } from './use-native-chat-elapsed-seconds'

// Literal keys with literal fallbacks: a dynamic key registers no catalog reference.
function turnStatusLabel(
  key: ReturnType<typeof describeNativeChatTurnStatus>['key'],
  duration: string,
  t: Translate = translate
): string {
  switch (key) {
    case 'workedFor':
      return t('components.native-chat.status.workedFor', NATIVE_CHAT_TURN_STATUS_COPY.workedFor, {
        value0: duration
      })
    case 'interruptedAfter':
      return t(
        'components.native-chat.status.interruptedAfter',
        NATIVE_CHAT_TURN_STATUS_COPY.interruptedAfter,
        { value0: duration }
      )
    case 'failedAfter':
      return t(
        'components.native-chat.status.failedAfter',
        NATIVE_CHAT_TURN_STATUS_COPY.failedAfter,
        { value0: duration }
      )
    case 'workingFor':
      return t(
        'components.native-chat.status.workingFor',
        NATIVE_CHAT_TURN_STATUS_COPY.workingFor,
        { value0: duration }
      )
  }
}

/** Run the clock beneath the prompt; after settlement its duration toggles turn details. */
export function NativeChatWorkingStatus({
  bot,
  pendingLabel,
  startedAt,
  workedSeconds,
  verdict,
  expanded = false,
  onToggleExpanded,
  actions,
  joinsAbove = false,
  joinsBelow = false
}: {
  bot?: BotChatIdentity | null
  pendingLabel?: string
  startedAt: number | null
  workedSeconds?: number | null
  verdict?: AgentTurnOutcome
  expanded?: boolean
  onToggleExpanded?: () => void
  /** Controls at the line's end. */
  actions?: ReactNode
  /** A one-line row sits right above, so the line draws it the small gap under it (`-mt-2`; the
   *  slot estimate agrees). */
  joinsAbove?: boolean
  /** The row or block this line heads sits right below (a work, compaction, boxed error or reply
   *  row), so the line draws it the small gap under it (`-mb-2`; the slot estimate agrees). */
  joinsBelow?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const { cleanMode } = useLanyPreferences()
  const elapsedSeconds = useNativeChatElapsedSeconds(
    startedAt,
    workedSeconds == null && !pendingLabel
  )

  const { key, duration } = describeNativeChatTurnStatus({
    workedSeconds,
    elapsedSeconds,
    verdict
  })
  const label = pendingLabel ?? turnStatusLabel(key, duration, t)
  const detailsLabel = t(
    'components.native-chat.status.toggleDetails',
    NATIVE_CHAT_TURN_STATUS_COPY.toggleDetails
  )
  const parsedAvatar = parseBotAvatar(bot?.avatar ?? null)
  const useSigil = parsedAvatar?.kind === 'mascot'
  const useVendorTile = Boolean(bot && !bot.src && !parsedAvatar && bot.agent)
  const identity = bot ? (
    <span
      role="img"
      aria-label={bot.name}
      data-lany-turn-bot-avatar="true"
      className="mr-1 inline-flex shrink-0 items-center"
    >
      {useSigil ? (
        <LanySigilAvatar
          mascotId={parsedAvatar.id}
          seed={bot.id || bot.name}
          color={bot.avatarColor}
          className="size-6"
        />
      ) : (
        <BotAvatarTile
          src={bot.src}
          outfit={bot.outfit}
          fallback={
            useVendorTile && bot.agent ? <AgentIcon agent={bot.agent} size={15} /> : bot.fallback
          }
          className={cn('size-6 text-xs', useVendorTile && 'border-0 bg-transparent')}
        />
      )}
    </span>
  ) : null
  // `tabular-nums`: the live clock reflows its own label every second otherwise.
  const className = cn(
    'flex min-h-6 items-center gap-1 text-sm text-chat-foreground-faint tabular-nums',
    !actions && joinsAbove && '-mt-2',
    !actions && joinsBelow && '-mb-2'
  )
  const caret =
    workedSeconds != null && onToggleExpanded ? (
      <ChevronRight
        className={cn(
          'size-3.5 transition-transform motion-reduce:transition-none',
          expanded && 'rotate-90'
        )}
        aria-hidden="true"
      />
    ) : null
  const active = workedSeconds == null && !pendingLabel
  const statusOrb = cleanMode ? (
    active ? (
      <span
        aria-hidden="true"
        className="mr-0.5 inline-block size-1.5 shrink-0 rounded-full bg-(--lany-cobalt,#2563eb) shadow-[0_0_0_3px_var(--lany-cobalt-soft)]"
      />
    ) : verdict === 'failure' || verdict === 'interruption' || verdict === 'cancellation' ? (
      <span
        aria-hidden="true"
        className="mr-0.5 inline-block size-1.5 shrink-0 rounded-full bg-amber-500"
      />
    ) : (
      <Check
        aria-hidden="true"
        className="mr-0.5 size-3 shrink-0 text-emerald-600 dark:text-emerald-400"
      />
    )
  ) : null
  const content = (
    <>
      {identity}
      {bot?.showName ? (
        <>
          <span className="font-medium text-chat-foreground-strong">{bot.name}</span>
          <span aria-hidden="true" className="mx-0.5 text-muted-foreground/45">
            ·
          </span>
        </>
      ) : null}
      {statusOrb}
      <span>{label}</span>
      {caret}
    </>
  )
  // Built inline, not in a nested function, so the React Compiler memoizes this component.
  const line =
    workedSeconds != null && onToggleExpanded ? (
      <button
        type="button"
        data-native-chat-turn-status="settled"
        className={cn(
          className,
          'w-full text-left hover:text-chat-foreground-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
        )}
        aria-label={bot ? `${bot.name}, ${label}, ${detailsLabel}` : detailsLabel}
        aria-expanded={expanded}
        onClick={onToggleExpanded}
      >
        {content}
      </button>
    ) : (
      <div
        className={className}
        data-native-chat-turn-status={active ? 'active' : 'settled'}
        // Once settled, screen readers read the visible "Worked for…" text instead.
        aria-label={
          active
            ? [
                bot?.name,
                t(
                  'components.native-chat.status.responding',
                  NATIVE_CHAT_TURN_STATUS_COPY.responding
                )
              ]
                .filter(Boolean)
                .join(', ')
            : undefined
        }
      >
        {content}
      </div>
    )
  return actions ? (
    <div
      className={cn(
        'flex min-h-6 items-center gap-2',
        joinsAbove && '-mt-2',
        joinsBelow && '-mb-2'
      )}
    >
      <div className="min-w-0 flex-1">{line}</div>
      {actions}
    </div>
  ) : (
    line
  )
}
