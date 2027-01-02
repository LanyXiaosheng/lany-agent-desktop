import type {
  DiveActDelivery,
  DiveAuditEntry,
  DiveForegroundUpgrade,
  DivePendingApproval,
  DivePhase,
  DiveStepTraceEntry,
  DiveTargetWindow
} from '../../shared/skydive/skydive-types'
import type { SkydiveStateStore } from './skydive-state-store'
import type { SkydiveTakeoverMonitor } from './skydive-takeover-monitor'
import type { DiveWindowRect } from './skydive-target-resolver'
import { waitForDriveOverlay } from './skydive-windows'

export type DiveExecutionHost = {
  getPinnedTarget: () => DiveTargetWindow | null
  getActDelivery: () => DiveActDelivery
  setPhase: (phase: DivePhase, statusMessage: string) => void
  setTargetApp: (appName: string, windowTitle?: string, windowId?: number | null) => void
  setError: (message: string) => void
  showGuide: (rect: DiveWindowRect, label: string, sublabel: string) => void
  showClickRipple: (point: { x: number; y: number }, label: string) => void
  pushAudit: (entry: Omit<DiveAuditEntry, 'id' | 'timestampMs'>) => void
  upsertStep: (entry: DiveStepTraceEntry) => void
  setTargetRect: (rect: DiveWindowRect) => void
  beginAskAnswer: (prompt: string, targetApp: string, windowTitle: string) => void
  appendAskDelta: (delta: string, model?: string | null) => void
  finishAskAnswer: (model?: string | null, error?: string | null) => void
  beginAction: (message: string, foreground?: boolean) => Promise<void>
  runSyntheticInput: <T>(fn: () => Promise<T>) => Promise<T>
  requestApproval: (approval: DivePendingApproval, execute: () => Promise<void>) => void
  requestForegroundUpgrade: (
    upgrade: DiveForegroundUpgrade,
    executeForeground: () => Promise<void>
  ) => void
  handoffToAgent: (prompt: string, targetApp?: string) => Promise<void>
}

export function createExecutionHost({
  store,
  signal,
  takeoverMonitor,
  endAction,
  onApproval,
  onForegroundUpgrade,
  handoffToAgent
}: {
  store: SkydiveStateStore
  signal: AbortSignal
  takeoverMonitor: SkydiveTakeoverMonitor
  endAction: () => void
  onApproval: (execute: () => Promise<void>) => void
  onForegroundUpgrade: (executeForeground: () => Promise<void>) => void
  handoffToAgent: DiveExecutionHost['handoffToAgent']
}): DiveExecutionHost {
  return {
    getPinnedTarget: () => store.pinnedTarget,
    getActDelivery: () => store.actDelivery,
    setPhase: (phase, statusMessage) => {
      signal.throwIfAborted()
      if (store.driving && phase !== 'acting' && phase !== 'thinking') {
        endAction()
      }
      store.phase = phase
      store.statusMessage = statusMessage
      store.broadcast()
    },
    setTargetApp: (appName, windowTitle, windowId) => {
      signal.throwIfAborted()
      store.activeTargetApp = appName
      if (store.pinnedTarget && store.pinnedTarget.appName === appName) {
        store.pinnedTarget = {
          ...store.pinnedTarget,
          windowTitle: windowTitle ?? store.pinnedTarget.windowTitle,
          windowId: windowId ?? store.pinnedTarget.windowId
        }
      }
    },
    setError: (message) => {
      store.phase = 'error'
      store.lastError = message
      store.statusMessage = message
      store.broadcast()
    },
    showGuide: (rect, label, sublabel) => store.showGuideBanner(rect, label, sublabel),
    showClickRipple: (point, label) => store.showClickRipple(point, label),
    pushAudit: (entry) => {
      signal.throwIfAborted()
      store.pushAudit(entry)
    },
    upsertStep: (entry) => {
      signal.throwIfAborted()
      store.upsertStepTrace(entry)
    },
    setTargetRect: (rect) => {
      store.targetRect = rect
    },
    beginAskAnswer: (prompt, targetApp, windowTitle) => {
      signal.throwIfAborted()
      store.beginAskAnswer(prompt, targetApp, windowTitle)
    },
    appendAskDelta: (delta, model) => {
      if (!signal.aborted) {
        store.appendAskDelta(delta, model)
      }
    },
    finishAskAnswer: (model, error) => {
      store.finishAskAnswer(model, error)
    },
    beginAction: async (message, foreground = false) => {
      signal.throwIfAborted()
      store.phase = 'acting'
      store.statusMessage = message
      const wasDriving = store.driving
      const shouldDrive = foreground || store.actDelivery === 'foreground'
      store.driving = store.mode === 'act' && shouldDrive
      if (store.driving && !wasDriving) {
        store.escapeRegistered = takeoverMonitor.arm({ watchCursor: true })
      }
      store.broadcast()
      if (store.driving && !wasDriving) {
        await waitForDriveOverlay(signal)
      }
      signal.throwIfAborted()
    },
    runSyntheticInput: <T>(fn: () => Promise<T>): Promise<T> =>
      takeoverMonitor.runWithSyntheticInputGuard(fn),
    requestApproval: (approval, execute) => {
      endAction()
      store.pendingApproval = approval
      onApproval(execute)
      store.phase = 'awaiting-approval'
      store.expanded = true
      store.statusMessage = `高危拦截：${approval.detail}`
      store.broadcast()
    },
    requestForegroundUpgrade: (upgrade, executeForeground) => {
      endAction()
      store.pendingForegroundUpgrade = upgrade
      onForegroundUpgrade(executeForeground)
      store.phase = 'awaiting-foreground'
      store.expanded = true
      store.statusMessage = `需要切到前台：${upgrade.actionSummary}`
      store.broadcast()
    },
    handoffToAgent: (prompt, target) => {
      if (store.driving) {
        endAction()
      }
      return handoffToAgent(prompt, target)
    }
  }
}
