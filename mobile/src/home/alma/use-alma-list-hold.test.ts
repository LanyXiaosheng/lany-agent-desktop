import { describe, expect, it } from 'vitest'
import { ALMA_QUEUE_PILL_SCROLL_THRESHOLD, shouldShowAlmaQueuePill } from './use-alma-list-hold'

describe('shouldShowAlmaQueuePill', () => {
  it('stays hidden near top of list even with queued items', () => {
    expect(shouldShowAlmaQueuePill(0, 3, 2)).toBe(false)
    expect(shouldShowAlmaQueuePill(ALMA_QUEUE_PILL_SCROLL_THRESHOLD, 1, 0)).toBe(false)
  })

  it('shows once scrolled past threshold with blocked or done items', () => {
    expect(shouldShowAlmaQueuePill(ALMA_QUEUE_PILL_SCROLL_THRESHOLD + 1, 2, 0)).toBe(true)
    expect(shouldShowAlmaQueuePill(160, 0, 1)).toBe(true)
  })

  it('stays hidden when there are zero blocked and zero done items', () => {
    expect(shouldShowAlmaQueuePill(300, 0, 0)).toBe(false)
  })
})
