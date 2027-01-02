import type { ComputerActionResult } from '../../shared/computer/computer-use-runtime-types'
import { callComputerSidecarSnapshot } from '../computer/sidecar-transport/sidecar-client'
import type { StepObservation } from './skydive-action-dispatch'
import { captureMacScreenFallback } from './skydive-macos-bridge'
import type { DiveWindowRect } from './skydive-target-resolver'

export function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? new Error('Aborted'))
      return
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = (): void => {
      clearTimeout(timer)
      reject(signal.reason ?? new Error('Aborted'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export function isBackgroundUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false
  }
  const code = (error as { code?: unknown }).code
  const message = error instanceof Error ? error.message : String(error)
  return (
    code === 'background_unavailable' || /background_unavailable|restore-window/iu.test(message)
  )
}

export function verificationFeedback(result: ComputerActionResult | void): {
  tag?: string
  noop: boolean
  note?: string
} {
  const v = result && typeof result === 'object' ? result.action?.verification : undefined
  if (!v) {
    return { noop: false }
  }
  if (v.state === 'verified') {
    return { tag: `已校验(${v.property})`, noop: false }
  }
  if (v.reason === 'suspected_noop') {
    return {
      tag: '界面无变化',
      noop: true,
      note: 'suspected_noop: action ran but window state did not change; try another element, normX/normY click, or pasteText'
    }
  }
  if (v.reason === 'text_mismatch' || v.reason === 'focus_not_text_field') {
    return {
      tag: '输入未生效',
      noop: true,
      note: `${v.reason}: click the input field explicitly first or use setValue/pasteText`
    }
  }
  return { noop: false }
}

export async function readStepObservation(
  appName: string,
  windowId: number | null | undefined,
  fallbackTitle: string,
  fallbackRect: DiveWindowRect,
  useDiff: boolean
): Promise<StepObservation> {
  try {
    const snap = await callComputerSidecarSnapshot({
      app: appName,
      ...(windowId != null ? { windowId } : {}),
      screenshotFormat: 'jpeg',
      screenshotMaxEdge: 1280,
      includeElementFrames: true,
      treeDiff: useDiff
    })
    return {
      treeText: snap.snapshot.treeText,
      windowId: snap.snapshot.window.id ?? windowId,
      windowTitle: snap.snapshot.window.title || fallbackTitle,
      windowRect: snap.snapshot.window,
      elementFrames: snap.snapshot.elementFrames,
      screenshotBase64: snap.screenshot?.data,
      screenshotFormat: snap.screenshot?.format
    }
  } catch (error) {
    const shot = await captureMacScreenFallback()
    if (shot) {
      return {
        treeText: '',
        windowId,
        windowTitle: fallbackTitle,
        windowRect: fallbackRect,
        screenshotBase64: shot.base64,
        screenshotFormat: shot.format
      }
    }
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`无法读取桌面窗口（请检查辅助功能与屏幕录制权限）：${detail}`)
  }
}
