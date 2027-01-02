import { randomUUID } from 'node:crypto'
import type {
  DiveActDelivery,
  DiveAskAnswer,
  DiveAuditEntry,
  DiveForegroundUpgrade,
  DiveMode,
  DiveOverlayAnnotation,
  DivePendingApproval,
  DivePermissionsStatus,
  DivePhase,
  DiveStateSnapshot,
  DiveStepTraceEntry,
  DiveTargetWindow
} from '../../shared/skydive/skydive-types'
import { sendToMainWindow } from '../window/app-window-routing'
import { getFastModelStatus } from './skydive-fast-brain'
import type { DiveWindowRect } from './skydive-target-resolver'
import { sendDiveStateToIsland, syncOverlayWindow } from './skydive-windows'

const MAX_AUDIT_ENTRIES = 24
const MAX_TRACE_ENTRIES = 16
const GUIDE_ANNOTATION_TTL_MS = 7000
const RIPPLE_ANNOTATION_TTL_MS = 900

export class SkydiveStateStore {
  islandOpen = false
  expanded = false
  mode: DiveMode = 'ask'
  actDelivery: DiveActDelivery = 'background-first'
  phase: DivePhase = 'idle'
  listening = false
  liveTranscript = ''
  statusMessage = '按 ⌘⇧Space 唤起，看屏即问、精准指路或自动执行'
  activeTargetApp: string | null = null
  pinnedTarget: DiveTargetWindow | null = null
  permissions: DivePermissionsStatus = {
    accessibility: 'unknown',
    screenshots: 'unknown',
    checkedAtMs: 0
  }
  shortcutLabel = process.platform === 'darwin' ? '⌘⇧Space' : 'Ctrl+Shift+Space'
  driving = false
  escapeRegistered = false
  targetRect?: DiveWindowRect
  takeoverCount = 0
  askAnswer: DiveAskAnswer | null = null
  stepTrace: DiveStepTraceEntry[] = []
  pendingApproval: DivePendingApproval | null = null
  pendingForegroundUpgrade: DiveForegroundUpgrade | null = null
  recentAudit: DiveAuditEntry[] = []
  annotations: DiveOverlayAnnotation[] = []
  lastError: string | null = null

  private annotationTimer: ReturnType<typeof setTimeout> | null = null

  snapshot(): DiveStateSnapshot {
    return {
      islandOpen: this.islandOpen,
      expanded: this.expanded,
      mode: this.mode,
      actDelivery: this.actDelivery,
      phase: this.phase,
      listening: this.listening,
      liveTranscript: this.liveTranscript,
      statusMessage: this.statusMessage,
      activeTargetApp: this.activeTargetApp ?? this.pinnedTarget?.appName ?? null,
      pinnedTarget: this.pinnedTarget,
      permissions: this.permissions,
      shortcutLabel: this.shortcutLabel,
      driving: this.driving,
      escapeRegistered: this.escapeRegistered,
      takeoverCount: this.takeoverCount,
      askAnswer: this.askAnswer,
      stepTrace: this.stepTrace,
      pendingApproval: this.pendingApproval,
      pendingForegroundUpgrade: this.pendingForegroundUpgrade,
      recentAudit: this.recentAudit,
      fastModel: getFastModelStatus(),
      lastError: this.lastError
    }
  }

  pushAudit(entry: Omit<DiveAuditEntry, 'id' | 'timestampMs'>): void {
    this.recentAudit = [
      { id: randomUUID(), timestampMs: Date.now(), ...entry },
      ...this.recentAudit
    ].slice(0, MAX_AUDIT_ENTRIES)
  }

  upsertStepTrace(entry: DiveStepTraceEntry): void {
    const idx = this.stepTrace.findIndex((item) => item.id === entry.id)
    if (idx === -1) {
      this.stepTrace = [...this.stepTrace, entry].slice(-MAX_TRACE_ENTRIES)
    } else {
      const next = [...this.stepTrace]
      next[idx] = entry
      this.stepTrace = next
    }
    this.broadcast()
  }

  beginAskAnswer(prompt: string, targetApp: string, windowTitle: string): void {
    this.askAnswer = {
      id: randomUUID(),
      prompt,
      text: '',
      streaming: true,
      targetApp,
      windowTitle,
      model: null,
      error: null,
      updatedAtMs: Date.now()
    }
    this.phase = 'streaming'
    this.expanded = true
    this.broadcast()
  }

  appendAskDelta(delta: string, model?: string | null): void {
    if (!this.askAnswer) {
      return
    }
    this.askAnswer = {
      ...this.askAnswer,
      text: `${this.askAnswer.text}${delta}`,
      model: model ?? this.askAnswer.model,
      updatedAtMs: Date.now()
    }
    this.broadcast()
  }

  finishAskAnswer(model?: string | null, error?: string | null): void {
    if (!this.askAnswer) {
      return
    }
    this.askAnswer = {
      ...this.askAnswer,
      streaming: false,
      model: model ?? this.askAnswer.model,
      error: error ?? null,
      updatedAtMs: Date.now()
    }
    this.broadcast()
  }

  showGuideBanner(rect: DiveWindowRect, label: string, sublabel: string): void {
    this.annotations = [
      {
        id: randomUUID(),
        kind: 'highlight',
        rect: {
          x: Math.round(rect.x ?? 80),
          y: Math.round(rect.y ?? 80),
          width: Math.max(24, Math.round(rect.width)),
          height: Math.max(20, Math.round(rect.height))
        },
        label,
        sublabel,
        tone: 'accent',
        expiresAtMs: Date.now() + GUIDE_ANNOTATION_TTL_MS
      }
    ]
    if (this.annotationTimer) {
      clearTimeout(this.annotationTimer)
    }
    this.annotationTimer = setTimeout(() => {
      this.clearAnnotations()
      if (this.phase === 'guiding') {
        this.phase = 'idle'
        this.broadcast()
      }
    }, GUIDE_ANNOTATION_TTL_MS)
    this.annotationTimer.unref?.()
    this.broadcastOverlay()
  }

  showClickRipple(point: { x: number; y: number }, label: string): void {
    const id = randomUUID()
    const next: DiveOverlayAnnotation = {
      id,
      kind: 'ripple',
      point: { x: Math.round(point.x), y: Math.round(point.y) },
      label,
      tone: 'accent',
      expiresAtMs: Date.now() + RIPPLE_ANNOTATION_TTL_MS
    }
    this.annotations = [...this.annotations.filter((item) => item.kind !== 'ripple'), next]
    this.broadcastOverlay()
    const timer = setTimeout(() => {
      this.annotations = this.annotations.filter((item) => item.id !== id)
      this.broadcastOverlay()
    }, RIPPLE_ANNOTATION_TTL_MS)
    timer.unref?.()
  }

  clearAnnotations(): void {
    this.annotations = []
    if (this.annotationTimer) {
      clearTimeout(this.annotationTimer)
      this.annotationTimer = null
    }
    this.broadcastOverlay()
  }

  broadcast(): void {
    const snap = this.snapshot()
    sendDiveStateToIsland(snap)
    sendToMainWindow('skydive:stateChanged', snap)
    this.broadcastOverlay()
  }

  broadcastOverlay(): void {
    syncOverlayWindow(
      {
        active:
          this.driving &&
          this.mode === 'act' &&
          (this.phase === 'acting' || this.phase === 'thinking'),
        mode: this.mode,
        phase: this.phase,
        statusLabel: this.statusMessage,
        annotations: this.annotations
      },
      this.driving ? this.targetRect : undefined
    )
  }
}
