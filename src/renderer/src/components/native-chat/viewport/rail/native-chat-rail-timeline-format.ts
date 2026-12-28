import type { NativeChatRailItem } from './native-chat-message-rail-items'

export function formatRailClock(date: Date): string {
  const h = date.getHours()
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

export function isSameRailCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function formatRailDateRangeSubtitle(
  items: readonly NativeChatRailItem[],
  intlLocale: string,
  turnCountLabel: string
): string {
  const validDates = items
    .map((item) => (item.timestamp === null ? null : new Date(item.timestamp)))
    .filter((date): date is Date => date !== null && !Number.isNaN(date.getTime()))

  if (validDates.length === 0) {
    return turnCountLabel
  }

  const first = validDates[0]
  const last = validDates.at(-1) ?? first
  const dateFmt = new Intl.DateTimeFormat(intlLocale, {
    month: 'short',
    day: 'numeric',
    weekday: 'short'
  })

  if (isSameRailCalendarDay(first, last)) {
    const timePart =
      first.getTime() === last.getTime()
        ? formatRailClock(first)
        : `${formatRailClock(first)} – ${formatRailClock(last)}`
    return `${dateFmt.format(first)}, ${timePart} · ${turnCountLabel}`
  }

  const shortDayFmt = new Intl.DateTimeFormat(intlLocale, { month: 'short', day: 'numeric' })
  return `${shortDayFmt.format(first)} ${formatRailClock(first)} – ${shortDayFmt.format(last)} ${formatRailClock(last)} · ${turnCountLabel}`
}
