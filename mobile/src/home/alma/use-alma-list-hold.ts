import { useCallback, useEffect, useRef, useState } from 'react'

export const ALMA_QUEUE_PILL_SCROLL_THRESHOLD = 96
const DEFAULT_SETTLE_MS = 320

export function shouldShowAlmaQueuePill(scrollY: number, blocked: number, done: number): boolean {
  return scrollY > ALMA_QUEUE_PILL_SCROLL_THRESHOLD && (blocked > 0 || done > 0)
}

/**
 * Alma's ListHold mechanic: freezes live snapshot updates while the user is actively
 * scrolling or touching a list, then flushes the latest data after a brief settle grace.
 */
export function useAlmaListHold<T>(liveValue: T, settleMs = DEFAULT_SETTLE_MS) {
  const [heldValue, setHeldValue] = useState<T | null>(null)
  const latestRef = useRef(liveValue)
  latestRef.current = liveValue
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => clearTimer, [clearTimer])

  const setHolding = useCallback(
    (holding: boolean) => {
      clearTimer()
      if (holding) {
        setHeldValue((current) => (current === null ? latestRef.current : current))
        return
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        setHeldValue(null)
      }, settleMs)
    },
    [clearTimer, settleMs]
  )

  return {
    value: heldValue ?? liveValue,
    holding: heldValue !== null,
    setHolding
  }
}
