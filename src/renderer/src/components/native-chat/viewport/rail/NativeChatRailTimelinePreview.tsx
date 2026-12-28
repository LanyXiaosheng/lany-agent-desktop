import { useMemo } from 'react'
import { cn } from '@/lib/class-names'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import type { NativeChatRailItem } from './native-chat-message-rail-items'
import { nativeChatRailItemLabel } from './native-chat-rail-item-label'
import { formatRailClock, formatRailDateRangeSubtitle } from './native-chat-rail-timeline-format'

/**
 * Antigravity-style chronological timeline outline card shown when hovering the message rail.
 * Displays the conversation title, formatted date & time range, turn count, and clickable
 * timestamped turn rows so users can scan and jump to any prompt immediately.
 */
export function NativeChatRailTimelinePreview({
  items,
  highlightedId,
  activeId,
  onSelect
}: {
  items: readonly NativeChatRailItem[]
  highlightedId: string | null
  activeId: string | null
  onSelect: (item: NativeChatRailItem) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const intlLocale = useIntlLocale()

  const turnCountLabel = t('components.native-chat.railTurnCount', '{{count}} turns', {
    count: items.length
  })

  const subtitle = useMemo(
    () => formatRailDateRangeSubtitle(items, intlLocale, turnCountLabel),
    [items, intlLocale, turnCountLabel]
  )

  const titleItem = items[0]
  if (!titleItem) {
    return null
  }
  const heading = nativeChatRailItemLabel(titleItem, t)

  return (
    <div className="flex flex-col gap-2">
      <div className="space-y-0.5 border-b border-border/60 pb-2">
        <div className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-foreground">
          {heading}
        </div>
        <div className="truncate text-[11.5px] text-muted-foreground tabular-nums">{subtitle}</div>
      </div>

      <div className="scrollbar-sleek flex max-h-[264px] flex-col gap-0.5 overflow-y-auto pr-0.5">
        {items.map((item) => {
          const date = item.timestamp === null ? null : new Date(item.timestamp)
          const timeLabel = date && !Number.isNaN(date.getTime()) ? formatRailClock(date) : '--:--'
          const isCurrent = item.id === highlightedId || item.id === activeId
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className={cn(
                'flex w-full cursor-pointer items-baseline gap-2.5 rounded-md px-1.5 py-1 text-left text-[12.5px] leading-snug transition-colors',
                isCurrent
                  ? 'bg-accent/75 font-medium text-foreground'
                  : 'text-foreground/85 hover:bg-accent/55 hover:text-foreground'
              )}
            >
              <span className="w-[34px] shrink-0 text-[11.5px] font-normal text-muted-foreground tabular-nums">
                {timeLabel}
              </span>
              <span className="min-w-0 flex-1 truncate">{nativeChatRailItemLabel(item, t)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
