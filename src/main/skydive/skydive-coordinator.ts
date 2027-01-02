import type {
  DiveActDelivery,
  DiveCommandRequest,
  DiveMode,
  DivePermissionsStatus,
  DiveStateSnapshot,
  DiveTargetAppSummary,
  DiveTargetWindow
} from '../../shared/skydive/skydive-types'
import {
  bindDiveSystemInterrupt,
  DIVE_MODE_STATUS,
  prepareDiveTurnState,
  recordDiveTurnFailure,
  SkydiveCoordinatorGates
} from './skydive-coordinator-gates'
import { createExecutionHost } from './skydive-execution-host'
import { executeDiveCommand } from './skydive-executor'
import { clearFastModelConfig, saveFastModelConfig } from './skydive-fast-brain'
import { sendDiveHandoff } from './skydive-handoff'
import { readDivePermissionsStatus, requestDivePermission } from './skydive-permissions'
import { SkydiveStateStore } from './skydive-state-store'
import { SkydiveTakeoverMonitor } from './skydive-takeover-monitor'
import { captureActiveTargetWindow, listAvailableTargets } from './skydive-target-resolver'
import { closeSkydiveWindows, hideIslandWindow, showIslandWindow } from './skydive-windows'

export class SkydiveCoordinator {
  private readonly store = new SkydiveStateStore()
  private readonly gates = new SkydiveCoordinatorGates()
  private activeAbort: AbortController | null = null

  private readonly takeoverMonitor = new SkydiveTakeoverMonitor({
    onTakeover: (trigger) => {
      this.store.takeoverCount += 1
      this.emergencyStop(
        trigger === 'mouse' ? '检测到人工移动鼠标，已立即交还控制权' : '已按 Esc 紧急停止'
      )
    }
  })

  private readonly interrupt = (): void => {
    if (this.activeAbort || this.gates.hasPending()) {
      this.emergencyStop('桌面环境已切换，操作已停止')
    } else {
      this.store.clearAnnotations()
    }
  }

  private readonly unbindSystemEvents: () => void

  constructor() {
    this.unbindSystemEvents = bindDiveSystemInterrupt(this.interrupt)
  }

  getState = (): DiveStateSnapshot => this.store.snapshot()
  setShortcutLabel = (label: string): void => {
    this.store.shortcutLabel = label
    this.store.broadcast()
  }
  toggleIsland = (): Promise<DiveStateSnapshot> => this.setIslandOpen(!this.store.islandOpen)
  listTargets = (): Promise<DiveTargetAppSummary[]> => listAvailableTargets()
  clearAnnotations = (): void => this.store.clearAnnotations()
  saveFastModel = (config: Parameters<typeof saveFastModelConfig>[0]) => {
    const status = saveFastModelConfig(config)
    this.store.lastError = null
    this.store.broadcast()
    return status
  }
  clearFastModel = () => {
    const status = clearFastModelConfig()
    this.store.broadcast()
    return status
  }

  async setIslandOpen(open: boolean): Promise<DiveStateSnapshot> {
    if (open) {
      if (!this.store.pinnedTarget?.pinned) {
        const captured = await captureActiveTargetWindow()
        if (captured) {
          this.store.pinnedTarget = captured
          this.store.activeTargetApp = captured.appName
        }
      }
      this.store.islandOpen = true
      this.store.expanded = true
      showIslandWindow(() => {
        this.interrupt()
        this.store.islandOpen = false
        this.store.listening = false
        this.store.broadcast()
      })
      void this.refreshPermissions()
    } else {
      this.store.islandOpen = false
      this.store.listening = false
      this.interrupt()
      hideIslandWindow()
    }
    this.store.broadcast()
    return this.getState()
  }

  setExpanded = (expanded: boolean): DiveStateSnapshot => {
    this.store.expanded = expanded
    if (expanded) {
      void this.refreshPermissions()
    }
    this.store.broadcast()
    return this.getState()
  }

  setMode(mode: DiveMode): DiveStateSnapshot {
    if (this.store.mode === mode) {
      return this.getState()
    }
    this.interrupt()
    this.store.phase = 'idle'
    this.store.lastError = null
    this.store.mode = mode
    this.store.liveTranscript = ''
    this.store.stepTrace = []
    this.store.statusMessage = DIVE_MODE_STATUS[mode]
    this.store.broadcast()
    return this.getState()
  }

  setActDelivery(delivery: DiveActDelivery): DiveStateSnapshot {
    this.store.actDelivery = delivery
    this.store.statusMessage =
      delivery === 'background-first'
        ? '已切换为「后台优先」：尽量静默操控，不抢鼠标'
        : '已切换为「前台接管」：移动鼠标或按 Esc 秒停'
    this.store.broadcast()
    return this.getState()
  }

  pinTarget(target: DiveTargetWindow | null): DiveStateSnapshot {
    this.store.pinnedTarget = target ? { ...target, pinned: true } : null
    this.store.activeTargetApp = target?.appName ?? null
    this.store.lastError = null
    this.store.statusMessage = target
      ? `已锁定目标：${target.appName}`
      : '已取消锁定，将自动跟随当前窗口'
    this.store.broadcast()
    return this.getState()
  }

  async refreshTarget(): Promise<DiveStateSnapshot> {
    const captured = await captureActiveTargetWindow()
    if (captured) {
      this.store.pinnedTarget = captured
      this.store.activeTargetApp = captured.appName
      this.store.lastError = null
      this.store.statusMessage = `当前目标：${captured.appName}`
    }
    this.store.broadcast()
    return this.getState()
  }

  async refreshPermissions(): Promise<DivePermissionsStatus> {
    this.store.permissions = await readDivePermissionsStatus()
    this.store.broadcast()
    return this.store.permissions
  }

  async requestPermission(id?: 'accessibility' | 'screenshots'): Promise<DivePermissionsStatus> {
    this.store.permissions = await requestDivePermission(id)
    this.store.broadcast()
    return this.store.permissions
  }

  setListening(listening: boolean): DiveStateSnapshot {
    this.store.listening = listening
    if (listening && this.store.phase === 'idle') {
      this.store.phase = 'listening'
      this.store.statusMessage = '正在聆听语音指令…'
    } else if (!listening && this.store.phase === 'listening') {
      this.store.phase = 'idle'
      this.store.statusMessage = '语音已暂停，可直接输入或再次点击说话'
    }
    this.store.broadcast()
    return this.getState()
  }

  updateTranscript = (text: string): DiveStateSnapshot => {
    this.store.liveTranscript = text
    this.store.broadcast()
    return this.getState()
  }

  clearAnswer = (): DiveStateSnapshot => {
    this.store.askAnswer = null
    this.store.stepTrace = []
    this.store.lastError = null
    this.store.broadcast()
    return this.getState()
  }

  clearAudit = (): DiveStateSnapshot => {
    this.store.recentAudit = []
    this.store.broadcast()
    return this.getState()
  }

  emergencyStop(reason = '已手动停止当前桌面操作'): DiveStateSnapshot {
    this.abortCurrent()
    this.endAction()
    this.gates.clearAll(this.store)
    if (this.store.askAnswer?.streaming) {
      this.store.finishAskAnswer(undefined, null)
    }
    this.store.listening = false
    this.store.lastError = null
    this.store.phase = 'paused'
    this.store.statusMessage = reason
    this.store.clearAnnotations()
    this.store.broadcast()
    return this.getState()
  }

  approvePending = async (id: string, via: 'click' | 'voice'): Promise<DiveStateSnapshot> => {
    await this.gates.approve(this.store, id, via)
    return this.getState()
  }

  rejectPending = (id: string): DiveStateSnapshot => {
    this.gates.reject(this.store, id, this.abortCurrent)
    return this.getState()
  }

  confirmForegroundUpgrade = async (id: string): Promise<DiveStateSnapshot> => {
    await this.gates.confirmForeground(this.store, id)
    return this.getState()
  }

  dismissForegroundUpgrade = (id: string): DiveStateSnapshot => {
    this.gates.dismissForeground(this.store, id, this.abortCurrent)
    return this.getState()
  }

  async submitCommand(request: DiveCommandRequest): Promise<DiveStateSnapshot> {
    const prompt = request.prompt.trim()
    if (!prompt || this.activeAbort || this.gates.hasPending()) {
      return this.getState()
    }
    const effectiveMode = request.mode ?? this.store.mode
    prepareDiveTurnState(this.store, effectiveMode, prompt)

    const abort = new AbortController()
    this.activeAbort = abort
    return this.runTurn(abort, () =>
      executeDiveCommand(
        createExecutionHost({
          store: this.store,
          signal: abort.signal,
          takeoverMonitor: this.takeoverMonitor,
          endAction: () => this.endAction(),
          onApproval: (fn) => this.gates.setApproval(() => this.runTurn(abort, fn).then(() => {})),
          onForegroundUpgrade: (fn) =>
            this.gates.setForegroundUpgrade(() => this.runTurn(abort, fn).then(() => {})),
          handoffToAgent: (p, app) => sendDiveHandoff(this.store, p, abort.signal, app)
        }),
        {
          prompt,
          mode: effectiveMode,
          source: request.source,
          explicitTargetApp: request.targetApp,
          explicitWindowId: request.windowId ?? null,
          signal: abort.signal
        }
      )
    )
  }

  handoffToAgent = (prompt: string, explicitApp?: string): Promise<DiveStateSnapshot> =>
    this.submitCommand({ prompt, source: 'handoff', targetApp: explicitApp })

  dispose(): void {
    this.unbindSystemEvents()
    this.abortCurrent()
    this.endAction()
    this.store.clearAnnotations()
    closeSkydiveWindows()
  }

  private abortCurrent = (): void => {
    this.activeAbort?.abort()
    this.activeAbort = null
  }

  private endAction = (): void => {
    this.takeoverMonitor.disarm()
    this.store.driving = false
    this.store.escapeRegistered = false
  }

  private async runTurn(
    abort: AbortController,
    run: () => Promise<void>
  ): Promise<DiveStateSnapshot> {
    try {
      this.store.escapeRegistered = this.takeoverMonitor.arm({ watchCursor: false })
      await run()
    } catch (error) {
      if (!abort.signal.aborted) {
        recordDiveTurnFailure(this.store, error)
      }
    } finally {
      if (this.activeAbort === abort) {
        this.endAction()
        if (!this.gates.hasPending()) {
          this.activeAbort = null
        }
        this.store.broadcast()
      }
    }
    return this.getState()
  }
}

let sharedCoordinator: SkydiveCoordinator | null = null
export const getSkydiveCoordinator = (): SkydiveCoordinator =>
  (sharedCoordinator ??= new SkydiveCoordinator())
