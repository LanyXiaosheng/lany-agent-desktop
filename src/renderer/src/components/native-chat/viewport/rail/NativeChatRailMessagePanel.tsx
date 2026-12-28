// The long-chat timeline panel beside the rail: inline (no portal, no global Escape) so hover mode never owns focus or keys.

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { MENU_SURFACE_CLASS } from '@/components/ui/menu-surface'
import { cn } from '@/lib/class-names'
import { useWindowedCommandVirtualizer } from '@/lib/list-interaction/use-windowed-command-virtualizer'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { useNowSnapshot } from '@/lib/window-activity/use-now'
import {
  getNativeChatMessageDay,
  getNativeChatMessageTimeFormatter
} from '../../../../../../shared/native-chat/transcript/messages/native-chat-message-time'
import type { NativeChatRailItem } from './native-chat-message-rail-items'
import { filterNativeChatRailItems, nativeChatRailRowDisplay } from './native-chat-rail-filter'
import { nativeChatRailItemLabel } from './native-chat-rail-item-label'
import {
  formatRailClock,
  formatRailDateRangeSubtitle,
  isSameRailCalendarDay
} from './native-chat-rail-timeline-format'
import type { NativeChatRailListMode } from './use-native-chat-rail-list-open'

const ROW_PX = 28
const LIST_PAD_TOP_PX = 6
const LIST_PAD_BOTTOM_PX = 8
const TIME_CLASS = 'text-[11.5px] whitespace-nowrap tabular-nums'
// Bold accent text, not a fill: a translucent fill over the muted row text reads muddy in dark.
const MARK_CLASS = 'bg-transparent p-0 font-semibold text-theme-accent'

export function NativeChatRailMessagePanel({
  panelRef,
  panelId,
  items,
  activeId,
  mode,
  focusRequest,
  onPick,
  onEscape,
  onPromote,
  onFocusLeave,
  onPointerEnter,
  onPointerLeave
}: {
  panelRef: React.RefObject<HTMLDivElement | null>
  panelId: string
  /** Every prompt, loaded or outline-only, oldest first. */
  items: readonly NativeChatRailItem[]
  activeId: string | null
  mode: NativeChatRailListMode
  focusRequest: number
  onPick: (id: string) => void
  onEscape: () => void
  onPromote: () => void
  onFocusLeave: () => void
  onPointerEnter: (event: React.PointerEvent) => void
  onPointerLeave: (event: React.PointerEvent) => void
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const today = useNowSnapshot(30_000, getNativeChatMessageDay)
  const focused = mode === 'focus'
  const [query, setQuery] = useState('')
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const filterRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const sizerRef = useRef<HTMLDivElement | null>(null)
  const [timeWidth, setTimeWidth] = useState(34)
  const alignRef = useRef<'center' | 'auto'>('center')

  const results = useMemo(() => filterNativeChatRailItems(items, query), [items, query])
  const turnCountLabel = t('components.native-chat.railTurnCount', '{{count}} turns', {
    count: items.length
  })
  const subtitle = useMemo(
    () => formatRailDateRangeSubtitle(items, intlLocale, turnCountLabel),
    [items, intlLocale, turnCountLabel]
  )
  const heading = items[0] ? nativeChatRailItemLabel(items[0], t) : ''

  const times = useMemo(() => {
    const formatter = getNativeChatMessageTimeFormatter(intlLocale, today)
    const byId = new Map<string, string>()
    for (const item of items) {
      const date = item.timestamp === null ? null : new Date(item.timestamp)
      if (date && !Number.isNaN(date.getTime())) {
        byId.set(
          item.id,
          isSameRailCalendarDay(date, today.date)
            ? formatRailClock(date)
            : formatter.formatCompact(date, today.date)
        )
      }
    }
    return byId
  }, [intlLocale, items, today])
  const distinctTimes = useMemo(() => Array.from(new Set(['--:--', ...times.values()])), [times])

  // One width for every row's leading timestamp column so prompt text aligns vertically.
  useLayoutEffect(() => {
    const sizer = sizerRef.current
    if (!sizer) {
      return
    }
    const measure = (): void =>
      setTimeWidth(Math.max(34, Math.ceil(sizer.getBoundingClientRect().width)))
    measure()
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(measure)
    observer.observe(sizer)
    return () => observer.disconnect()
  }, [])

  let highlightIndex = results.findIndex((result) => result.item.id === highlightId)
  if (highlightIndex === -1 && results.length > 0) {
    const active = query.trim() ? -1 : results.findIndex((result) => result.item.id === activeId)
    highlightIndex = active !== -1 ? active : query.trim() ? 0 : results.length - 1
  }

  const optionId = (id: string): string => `${panelId}-opt-${encodeURIComponent(id)}`

  const resultIds = useMemo(() => results.map(({ item }) => item.id), [results])
  const { virtualItems, viewportHeight, totalSize, scrollToIndex } = useWindowedCommandVirtualizer({
    itemKeys: resultIds,
    scrollElement: () => listRef.current,
    estimateSize: () => ROW_PX,
    activeIndex: highlightIndex,
    overscan: 10,
    padding: { start: LIST_PAD_TOP_PX, end: LIST_PAD_BOTTOM_PX }
  })

  // Keep the highlight in view when it or the results move; wheel browsing changes neither.
  useLayoutEffect(() => {
    if (highlightIndex < 0 || viewportHeight === 0) {
      return
    }
    scrollToIndex(highlightIndex, { align: alignRef.current })
    alignRef.current = 'auto'
  }, [highlightIndex, results, viewportHeight, scrollToIndex])

  // A keyboard open moves focus to the filter, also when hover had already mounted the panel.
  useLayoutEffect(() => {
    if (focused && focusRequest > 0) {
      filterRef.current?.focus()
    }
  }, [focusRequest, focused])

  const highlighted = highlightIndex < 0 ? undefined : results[highlightIndex]
  const highlightMounted = virtualItems.some((item) => item.index === highlightIndex)

  const move = (step: number): void => {
    const next = results[Math.min(results.length - 1, Math.max(0, highlightIndex + step))]
    if (next) {
      setHighlightId(next.item.id)
    }
  }
  // Enter acts on what the reader can see: an offscreen highlight is scrolled in first.
  const pickHighlighted = (): void => {
    const list = listRef.current
    if (!highlighted || !list) {
      return
    }
    const listRect = list.getBoundingClientRect()
    if (listRect.height <= 0) {
      return
    }
    const option = document.getElementById(optionId(highlighted.item.id))
    const rect = option?.getBoundingClientRect()
    if (rect && rect.bottom > listRect.top && rect.top < listRect.bottom) {
      onPick(highlighted.item.id)
      return
    }
    scrollToIndex(highlightIndex, { align: 'auto' })
  }

  const matchCount = query.trim()
    ? t('components.native-chat.railMatchCount', '{{count}} of {{total}}', {
        count: results.length,
        total: items.length
      })
    : null
  const noMatches =
    results.length === 0 ? t('components.native-chat.railNoMatches', 'No messages match') : null
  // The list keeps the full list's height while filtering, so the field never moves.
  const listHeight = items.length * ROW_PX + LIST_PAD_TOP_PX + LIST_PAD_BOTTOM_PX
  const filterLabel = t('components.native-chat.railFilterPlaceholder', 'Filter your messages')
  const listId = `${panelId}-list`

  return (
    <div
      ref={panelRef}
      id={panelId}
      role={focused ? 'dialog' : undefined}
      aria-label={focused ? t('components.native-chat.railLabel', 'Your messages') : undefined}
      data-native-chat-rail-panel
      data-native-chat-typing-redirect-ignore="true"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      // A hover-opened list leaves focus where it was: only the filter takes it.
      onPointerDown={(event) => {
        if (event.target !== filterRef.current) {
          event.preventDefault()
        }
      }}
      onFocus={() => {
        if (!focused) {
          onPromote()
        }
      }}
      onBlur={(event) => {
        const next = event.relatedTarget
        if (next instanceof Node && event.currentTarget.contains(next)) {
          return
        }
        // The window losing focus keeps the panel; the filter regains focus with it.
        if (next === null && !document.hasFocus()) {
          return
        }
        onFocusLeave()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') {
          return
        }
        event.preventDefault()
        event.stopPropagation()
        if (query.length > 0) {
          alignRef.current = 'center'
          setHighlightId(null)
          setQuery('')
          return
        }
        onEscape()
      }}
      className={cn(
        MENU_SURFACE_CLASS,
        'absolute top-1/2 right-[44px] z-20 flex max-h-[64%] w-[332px] -translate-y-1/2 flex-col rounded-xl p-0'
      )}
    >
      {heading ? (
        <div className="shrink-0 space-y-0.5 border-b border-border/60 px-3 pt-3 pb-2">
          <div className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-foreground">
            {heading}
          </div>
          <div className="truncate text-[11.5px] text-muted-foreground tabular-nums">
            {subtitle}
          </div>
        </div>
      ) : null}
      <div className="relative mx-2.5 mt-2 mb-0.5 flex shrink-0 items-center gap-2">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={filterRef}
          density="compact"
          inset="leadingIcon"
          className="flex-1"
          autoComplete="off"
          value={query}
          placeholder={filterLabel}
          aria-label={filterLabel}
          role={focused ? 'combobox' : undefined}
          aria-controls={focused ? listId : undefined}
          aria-expanded={focused ? true : undefined}
          aria-autocomplete={focused ? 'list' : undefined}
          aria-activedescendant={
            focused && highlighted && highlightMounted ? optionId(highlighted.item.id) : undefined
          }
          onChange={(event) => {
            const next = event.target.value
            alignRef.current = next.trim() ? 'auto' : 'center'
            setHighlightId(null)
            setQuery(next)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              move(event.key === 'ArrowDown' ? 1 : -1)
            } else if (event.key === 'Enter') {
              event.preventDefault()
              pickHighlighted()
            }
          }}
        />
        {matchCount === null ? null : (
          <span aria-hidden className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {matchCount}
          </span>
        )}
      </div>
      <div role="status" aria-hidden={!focused} className="sr-only">
        {noMatches ?? matchCount}
      </div>
      <div
        ref={listRef}
        className="scrollbar-sleek relative min-h-0 shrink overflow-y-auto overscroll-contain px-2"
        style={{ height: listHeight }}
      >
        {noMatches === null ? null : (
          <p aria-hidden className="px-2 pt-2 text-xs text-muted-foreground">
            {noMatches}
          </p>
        )}
        <div
          id={listId}
          role={focused ? 'listbox' : undefined}
          aria-label={focused ? t('components.native-chat.railLabel', 'Your messages') : undefined}
          className="relative w-full"
          style={{ height: totalSize }}
        >
          {virtualItems.map((virtualItem) => {
            const result = results[virtualItem.index]
            if (!result) {
              return null
            }
            const { item } = result
            const selected = virtualItem.index === highlightIndex
            const current = item.id === activeId
            const display = nativeChatRailRowDisplay(nativeChatRailItemLabel(item, t), result.match)
            const { mark } = display
            const timeLabel = times.get(item.id) ?? '--:--'
            return (
              <div
                key={virtualItem.key}
                id={optionId(item.id)}
                role={focused ? 'option' : undefined}
                aria-selected={focused ? selected : undefined}
                aria-setsize={focused ? results.length : undefined}
                aria-posinset={focused ? virtualItem.index + 1 : undefined}
                tabIndex={-1}
                // Only a keyboard cursor fills the row; the pointer's row shows by hover.
                data-selected={focused && selected}
                data-current={current || undefined}
                onPointerMove={() => {
                  if (focused && highlightId !== item.id) {
                    setHighlightId(item.id)
                  }
                }}
                onClick={() => onPick(item.id)}
                className={cn(
                  'jump-palette-item absolute top-0 left-0 flex h-7 w-full cursor-pointer items-baseline gap-2.5 rounded-md px-2 pt-[5px] text-[12.5px] leading-snug text-foreground/85 transition-colors hover:bg-accent/55 hover:text-foreground',
                  'data-current:bg-accent/75 data-current:font-medium data-current:text-foreground'
                )}
                style={{ transform: `translateY(${virtualItem.start}px)` }}
              >
                <span
                  className={cn(TIME_CLASS, 'shrink-0 font-normal text-muted-foreground')}
                  style={{ width: timeWidth }}
                >
                  {timeLabel}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {mark === null ? (
                    display.text
                  ) : (
                    <>
                      {display.text.slice(0, mark.start)}
                      <mark className={MARK_CLASS}>{display.text.slice(mark.start, mark.end)}</mark>
                      {display.text.slice(mark.end)}
                    </>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      </div>
      <div
        ref={sizerRef}
        aria-hidden
        className="pointer-events-none invisible absolute top-0 left-0 h-0 w-max overflow-hidden"
      >
        {distinctTimes.map((time) => (
          <div key={time} className={TIME_CLASS}>
            {time}
          </div>
        ))}
      </div>
    </div>
  )
}
