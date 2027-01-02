import { randomUUID } from 'node:crypto'
import type { DiveHandoffPayload } from '../../shared/skydive/skydive-types'
import { isProtectedApprovalTarget } from '../../shared/skydive/skydive-safety'
import { callComputerSidecarSnapshot } from '../computer/sidecar-transport/sidecar-client'
import { isBackgroundLaunch } from '../window/activation/foreground-activation-policy'
import { mainWindow } from '../window/app-window-registry'
import { sendToMainWindow } from '../window/app-window-routing'
import { resolveForegroundTargetApp } from './skydive-executor'
import { captureMacScreenFallback } from './skydive-macos-bridge'
import type { SkydiveStateStore } from './skydive-state-store'

/** Package current screen screenshot + AX context and deliver it directly to Lany Agent's composer. */
export async function performDiveAgentHandoff(
  prompt: string,
  options: {
    explicitApp?: string
    windowId?: number | null
    answerContext?: string
    signal?: AbortSignal
  } = {}
): Promise<DiveHandoffPayload> {
  const targetApp = options.explicitApp ?? (await resolveForegroundTargetApp()) ?? 'Desktop'
  let windowTitle = ''
  let axSummary = ''
  let screenshotDataUrl: string | undefined

  if (targetApp !== 'Desktop' && !isProtectedApprovalTarget(targetApp)) {
    try {
      const snap = await callComputerSidecarSnapshot({
        app: targetApp,
        ...(options.windowId != null ? { windowId: options.windowId } : {}),
        screenshotFormat: 'jpeg',
        screenshotMaxEdge: 1440
      })
      windowTitle = snap.snapshot.window.title
      axSummary = snap.snapshot.treeText.split('\n').slice(0, 28).join('\n')
      if (snap.screenshot?.data) {
        screenshotDataUrl = `data:image/${snap.screenshot.format};base64,${snap.screenshot.data}`
      }
    } catch {
      const fallback = await captureMacScreenFallback()
      if (fallback) {
        screenshotDataUrl = `data:image/${fallback.format};base64,${fallback.base64}`
      }
    }
  } else {
    const fallback = await captureMacScreenFallback()
    if (fallback) {
      screenshotDataUrl = `data:image/${fallback.format};base64,${fallback.base64}`
    }
  }

  const payload: DiveHandoffPayload = {
    id: randomUUID(),
    prompt,
    targetApp,
    windowTitle,
    axSummary,
    screenshotDataUrl,
    answerContext: options.answerContext,
    createdAtMs: Date.now()
  }

  options.signal?.throwIfAborted()
  const mainWin = mainWindow()
  if (!isBackgroundLaunch() && mainWin && !mainWin.isDestroyed()) {
    if (mainWin.isMinimized()) {
      mainWin.restore()
    }
    mainWin.show()
    mainWin.focus()
  }
  sendToMainWindow('skydive:handoffReceived', payload)
  return payload
}

export async function sendDiveHandoff(
  store: SkydiveStateStore,
  prompt: string,
  signal: AbortSignal,
  explicitApp?: string
): Promise<void> {
  const startedAt = Date.now()
  store.phase = 'handoff'
  store.statusMessage = '正在截取当前画面与上下文，预填到主对话框…'
  store.broadcast()
  const targetApp = explicitApp ?? store.pinnedTarget?.appName
  const payload = await performDiveAgentHandoff(prompt, {
    explicitApp: targetApp,
    windowId: store.pinnedTarget?.windowId,
    answerContext: store.askAnswer?.text?.trim() || undefined,
    signal
  })
  signal.throwIfAborted()
  store.phase = 'idle'
  store.statusMessage = payload.screenshotDataUrl
    ? `已带图预填到主窗口输入框（来源：${payload.targetApp}）`
    : `已预填到主窗口输入框（来源：${payload.targetApp}）`
  store.pushAudit({
    mode: store.mode,
    prompt,
    engine: 'agent-handoff',
    targetApp: payload.targetApp,
    actionSummary: `带图派单至主对话框（${payload.windowTitle || payload.targetApp}）`,
    status: 'ok',
    durationMs: Date.now() - startedAt
  })
  store.broadcast()
}
