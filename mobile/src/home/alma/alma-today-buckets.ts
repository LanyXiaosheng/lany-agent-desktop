import type { ActivityEntry } from '../../activity/activity-entries'

export type AlmaTodayBucket = 'today' | 'yesterday' | 'earlier'

function startOfLocalDayMs(epochMs: number): number {
  const date = new Date(epochMs)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

export function almaTodayBucketFor(atMs: number, nowMs: number): AlmaTodayBucket {
  const todayStart = startOfLocalDayMs(nowMs)
  if (atMs >= todayStart) {
    return 'today'
  }
  const yesterdayStart = todayStart - 24 * 60 * 60_000
  if (atMs >= yesterdayStart) {
    return 'yesterday'
  }
  return 'earlier'
}

export function filterActivityByBucket(
  entries: readonly ActivityEntry[],
  bucket: AlmaTodayBucket,
  nowMs: number
): ActivityEntry[] {
  return entries.filter((entry) => almaTodayBucketFor(entry.at, nowMs) === bucket)
}

export function almaTodayHeadingForBucket(bucket: AlmaTodayBucket, nowMs: number): string {
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  if (bucket === 'today') {
    const now = new Date(nowMs)
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${days[now.getDay()] ?? ''}`
  }
  if (bucket === 'yesterday') {
    const y = new Date(nowMs - 24 * 60 * 60_000)
    return `${y.getMonth() + 1}月${y.getDate()}日 · 昨天`
  }
  const end = new Date(nowMs - 2 * 24 * 60 * 60_000)
  const start = new Date(nowMs - 8 * 24 * 60 * 60_000)
  return `${start.getMonth() + 1}月${start.getDate()}日 – ${end.getDate()}日`
}
