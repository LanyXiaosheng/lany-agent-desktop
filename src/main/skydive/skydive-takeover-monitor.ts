import { globalShortcut, screen } from 'electron'

export type TakeoverTrigger = 'mouse' | 'escape'

export type TakeoverMonitorOptions = {
  /** Pixel delta before physical cursor movement triggers takeover. */
  cursorDeltaPx?: number
  /** Polling interval in ms; 16ms balances responsive takeover with low CPU overhead. */
  pollIntervalMs?: number
  /** Settle window after synthetic input finishes before re-enabling human mouse detection. */
  syntheticSettleMs?: number
  /** Number of consecutive poll frames exceeding threshold to reject single-frame jitter. */
  requiredConsecutiveHits?: number
  /** Injectable cursor reader for deterministic unit tests. */
  readCursor?: () => { x: number; y: number } | null
  onTakeover: (trigger: TakeoverTrigger) => void
}

/**
 * Watches for physical user mouse movement or Escape while Dive is actively driving the desktop.
 * Uses a synthetic-input guard so AI-initiated pointer moves never self-abort, while Escape remains
 * live at all times and real human mouse movement still halts automation immediately.
 */
export class SkydiveTakeoverMonitor {
  private readonly cursorDeltaPx: number
  private readonly pollIntervalMs: number
  private readonly syntheticSettleMs: number
  private readonly requiredConsecutiveHits: number
  private readonly readCursor: () => { x: number; y: number } | null
  private readonly onTakeover: (trigger: TakeoverTrigger) => void

  private armed = false
  private escapeRegistered = false
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private lastPoint: { x: number; y: number } | null = null
  private syntheticDepth = 0
  private syntheticQuietUntilMs = 0
  private consecutiveHits = 0

  constructor(options: TakeoverMonitorOptions) {
    this.cursorDeltaPx = options.cursorDeltaPx ?? 24
    this.pollIntervalMs = options.pollIntervalMs ?? 16
    this.syntheticSettleMs = options.syntheticSettleMs ?? 160
    this.requiredConsecutiveHits = options.requiredConsecutiveHits ?? 2
    this.readCursor = options.readCursor ?? safeCursorPoint
    this.onTakeover = options.onTakeover
  }

  /** Arm takeover detection for an active execution turn. */
  arm(options: { watchCursor: boolean }): boolean {
    this.disarm()
    this.armed = true
    this.consecutiveHits = 0
    try {
      this.escapeRegistered = globalShortcut.register('Escape', () => {
        if (this.armed) {
          this.trigger('escape')
        }
      })
    } catch {
      this.escapeRegistered = false
    }

    if (options.watchCursor) {
      this.lastPoint = this.readCursor()
      this.pollTimer = setInterval(() => {
        this.checkCursor()
      }, this.pollIntervalMs)
      this.pollTimer.unref?.()
    }
    return this.escapeRegistered
  }

  /**
   * Suspend cursor-delta detection while Dive performs a synthetic mouse/keyboard action,
   * then re-anchor the cursor baseline once the OS settles so AI actions never trigger takeover.
   */
  async runWithSyntheticInputGuard<T>(fn: () => Promise<T>): Promise<T> {
    this.syntheticDepth += 1
    this.consecutiveHits = 0
    try {
      return await fn()
    } finally {
      this.syntheticDepth = Math.max(0, this.syntheticDepth - 1)
      if (this.syntheticDepth === 0) {
        this.lastPoint = this.readCursor()
        this.syntheticQuietUntilMs = Date.now() + this.syntheticSettleMs
        this.consecutiveHits = 0
      }
    }
  }

  disarm(): void {
    this.armed = false
    this.syntheticDepth = 0
    this.syntheticQuietUntilMs = 0
    this.consecutiveHits = 0
    if (this.pollTimer) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
    this.lastPoint = null
    if (this.escapeRegistered) {
      this.escapeRegistered = false
      try {
        globalShortcut.unregister('Escape')
      } catch {
        // App may already be shutting down.
      }
    }
  }

  private checkCursor(): void {
    if (!this.armed) {
      this.lastPoint = this.readCursor()
      return
    }
    const current = this.readCursor()
    if (this.syntheticDepth > 0 || Date.now() < this.syntheticQuietUntilMs) {
      this.lastPoint = current
      this.consecutiveHits = 0
      return
    }
    if (!current || !this.lastPoint) {
      this.lastPoint = current
      return
    }
    const dx = Math.abs(current.x - this.lastPoint.x)
    const dy = Math.abs(current.y - this.lastPoint.y)
    if (dx >= this.cursorDeltaPx || dy >= this.cursorDeltaPx) {
      this.consecutiveHits += 1
      this.lastPoint = current
      if (this.consecutiveHits >= this.requiredConsecutiveHits) {
        this.trigger('mouse')
      }
      return
    }
    this.consecutiveHits = 0
  }

  private trigger(reason: TakeoverTrigger): void {
    this.disarm()
    this.onTakeover(reason)
  }
}

function safeCursorPoint(): { x: number; y: number } | null {
  try {
    return screen.getCursorScreenPoint()
  } catch {
    return null
  }
}
