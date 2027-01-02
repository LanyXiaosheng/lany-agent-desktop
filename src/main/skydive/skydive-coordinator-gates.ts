import type { DiveMode } from '../../shared/skydive/skydive-types'
import type { SkydiveStateStore } from './skydive-state-store'
import { powerMonitor, screen } from 'electron'

export const DIVE_MODE_STATUS: Record<DiveMode, string> = {
  ask: '看屏问答：读懂当前窗口，绝不碰键鼠',
  guide: '精准指路：在屏幕上标出目标按钮位置',
  act: '自动执行：后台静默优先，随时可按 Esc 停止'
}

export const bindDiveSystemInterrupt = (onInterrupt: () => void): (() => void) => {
  powerMonitor.on('suspend', onInterrupt)
  powerMonitor.on('lock-screen', onInterrupt)
  screen.on('display-removed', onInterrupt)
  screen.on('display-metrics-changed', onInterrupt)
  return () => {
    powerMonitor.off('suspend', onInterrupt)
    powerMonitor.off('lock-screen', onInterrupt)
    screen.off('display-removed', onInterrupt)
    screen.off('display-metrics-changed', onInterrupt)
  }
}

export const prepareDiveTurnState = (
  store: SkydiveStateStore,
  mode: DiveMode,
  prompt: string
): void => {
  store.mode = mode
  store.lastError = null
  store.liveTranscript = prompt
  store.listening = false
  store.stepTrace = []
  if (mode !== 'ask') {
    store.askAnswer = null
  }
  store.clearAnnotations()
  store.targetRect = undefined
}

export const recordDiveTurnFailure = (store: SkydiveStateStore, error: unknown): void => {
  const message = error instanceof Error ? error.message : String(error)
  store.phase = 'error'
  store.lastError = message
  store.statusMessage = `执行失败：${message}`
  store.pushAudit({
    mode: store.mode,
    prompt: store.liveTranscript,
    engine: store.mode === 'ask' ? 'ask-stream' : 'fast-brain',
    targetApp: store.activeTargetApp ?? 'Desktop',
    actionSummary: message,
    status: 'error',
    durationMs: 0
  })
  store.broadcast()
}

/** Manages pending user approval and foreground-upgrade continuation closures for a Dive turn. */
export class SkydiveCoordinatorGates {
  private approvalExecutor: (() => Promise<void>) | null = null
  private foregroundExecutor: (() => Promise<void>) | null = null

  hasPending(): boolean {
    return this.approvalExecutor !== null || this.foregroundExecutor !== null
  }

  setApproval(executor: () => Promise<void>): void {
    this.approvalExecutor = executor
  }

  setForegroundUpgrade(executor: () => Promise<void>): void {
    this.foregroundExecutor = executor
  }

  clearAll(store: SkydiveStateStore): void {
    store.pendingApproval = null
    store.pendingForegroundUpgrade = null
    this.approvalExecutor = null
    this.foregroundExecutor = null
  }

  async approve(store: SkydiveStateStore, id: string, via: 'click' | 'voice'): Promise<void> {
    const pending = store.pendingApproval
    if (!pending || pending.id !== id) {
      return
    }
    if (pending.requiresPhysicalClick && via === 'voice') {
      store.statusMessage = '支付/删除/系统高危操作必须由你手动点击「允许」'
      store.broadcast()
      return
    }
    const executor = this.approvalExecutor
    store.pendingApproval = null
    this.approvalExecutor = null
    store.broadcast()
    if (executor) {
      await executor()
    }
  }

  reject(store: SkydiveStateStore, id: string, abortTurn: () => void): void {
    const rejected = store.pendingApproval
    if (!rejected || rejected.id !== id) {
      return
    }
    abortTurn()
    store.pendingApproval = null
    this.approvalExecutor = null
    store.phase = 'idle'
    store.statusMessage = `已取消：${rejected.summary}`
    store.pushAudit({
      mode: store.mode,
      prompt: rejected.summary,
      engine: 'local-ax',
      targetApp: rejected.targetApp,
      actionSummary: `用户拒绝执行（${rejected.risk}）`,
      status: 'cancelled',
      durationMs: Date.now() - rejected.createdAtMs
    })
    store.broadcast()
  }

  async confirmForeground(store: SkydiveStateStore, id: string): Promise<void> {
    const pending = store.pendingForegroundUpgrade
    if (!pending || pending.id !== id) {
      return
    }
    const executor = this.foregroundExecutor
    store.pendingForegroundUpgrade = null
    this.foregroundExecutor = null
    store.broadcast()
    if (executor) {
      await executor()
    }
  }

  dismissForeground(store: SkydiveStateStore, id: string, abortTurn: () => void): void {
    const pending = store.pendingForegroundUpgrade
    if (!pending || pending.id !== id) {
      return
    }
    abortTurn()
    store.pendingForegroundUpgrade = null
    this.foregroundExecutor = null
    store.phase = 'idle'
    store.statusMessage = `已取消前台切换：${pending.actionSummary}`
    store.broadcast()
  }
}
