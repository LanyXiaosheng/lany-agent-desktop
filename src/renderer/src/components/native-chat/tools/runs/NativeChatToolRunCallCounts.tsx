import { CircleX } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { NATIVE_CHAT_TOOL_ACTIVITY_COPY } from '../../../../../../shared/native-chat/tools/native-chat-tool-activity'

export function NativeChatToolRunCallCounts({
  failed,
  interrupted,
  failuresOnly,
  onToggleFailures
}: {
  failed: number
  interrupted: number
  failuresOnly: boolean
  onToggleFailures?: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!failed && !interrupted) {
    return null
  }
  return (
    <div className="flex min-h-6 max-w-full shrink-0 flex-wrap items-center gap-x-1.5 text-xs tabular-nums">
      {failed > 0 ? (
        <button
          type="button"
          aria-expanded={failuresOnly}
          aria-label={t(
            'components.native-chat.tool.failedCallsLabel',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.failedCallsLabel,
            { value0: failed }
          )}
          disabled={!onToggleFailures}
          title={
            !onToggleFailures
              ? t(
                  'components.native-chat.tool.failuresDuringFind',
                  'Close Find to show only failed calls'
                )
              : undefined
          }
          onClick={onToggleFailures}
          className="flex min-h-6 items-center gap-1 rounded-md px-1 font-medium text-destructive enabled:hover:bg-accent/20 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-expanded:bg-destructive/5"
        >
          <CircleX aria-hidden className="size-3.5 shrink-0" />
          {t(
            'components.native-chat.tool.failedCount',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.failedCount,
            { value0: failed }
          )}
        </button>
      ) : null}
      {interrupted > 0 ? (
        <span
          className="text-chat-foreground-faint"
          aria-label={t(
            'components.native-chat.tool.interruptedCallsLabel',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.interruptedCallsLabel,
            { value0: interrupted }
          )}
        >
          {t(
            'components.native-chat.tool.interruptedCount',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.interruptedCount,
            { value0: interrupted }
          )}
        </span>
      ) : null}
    </div>
  )
}
