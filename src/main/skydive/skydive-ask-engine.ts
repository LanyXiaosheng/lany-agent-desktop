import type { DiveFastModelStatus } from '../../shared/skydive/skydive-types'
import { callComputerSidecarSnapshot } from '../computer/sidecar-transport/sidecar-client'
import type { DiveExecutionHost } from './skydive-execution-host'
import { captureMacScreenFallback } from './skydive-macos-bridge'
import { DEFAULT_MAGPIE_BASE_URL } from './skydive-magpie'
import { setCachedAutoEndpoint, type ResolvedEndpoint } from './skydive-fast-model-store'
import {
  buildFastBrainHeaders,
  fastBrainCompletionUrl,
  fastBrainEndpointStatus,
  resolveEffectiveFastModel,
  resolveOllamaFallback
} from './skydive-fast-brain'
import { streamChatCompletion } from './skydive-stream-http'

const ASK_TIMEOUT_MS = 45_000

const ASK_SYSTEM_PROMPT = [
  'You are Lany Dive, a concise screen-aware desktop copilot.',
  'Answer the user directly in Chinese (unless they ask in English) based on the target window screenshot and accessibility tree.',
  'Be concrete, structured, and brief so it reads cleanly inside a compact floating Dynamic Island.',
  'Never invent UI elements or text that are not visible in the provided screenshot or accessibility tree.'
].join('\n')

export type AskScreenInput = {
  prompt: string
  appName: string
  windowTitle: string
  treeText: string
  screenshotBase64?: string
  screenshotFormat?: 'png' | 'jpeg'
  signal?: AbortSignal
  onModel?: (status: DiveFastModelStatus) => void
  onDelta: (delta: string) => void
}

/** Stream a concise screen-aware answer for Ask mode without touching mouse or keyboard. */
export async function streamAskScreenAnswer(input: AskScreenInput): Promise<{
  text: string
  model: string
}> {
  input.signal?.throwIfAborted()
  const resolved = await resolveEffectiveFastModel()
  input.signal?.throwIfAborted()
  input.onModel?.(fastBrainEndpointStatus(resolved))

  const userText = [
    `Target App: ${input.appName} (${input.windowTitle})`,
    `Question: ${input.prompt}`,
    input.treeText
      ? `Visible UI / Accessibility Text:\n${input.treeText.slice(0, 6500)}`
      : '(AX tree unavailable; rely on screenshot)'
  ].join('\n\n')

  const attachImage = Boolean(input.screenshotBase64 && resolved.supportsVision)
  const userContent: Record<string, unknown>[] = [{ type: 'text', text: userText }]
  if (attachImage && input.screenshotBase64) {
    const mime = input.screenshotFormat === 'png' ? 'image/png' : 'image/jpeg'
    userContent.push({
      type: 'image_url',
      image_url: { url: `data:${mime};base64,${input.screenshotBase64}` }
    })
  }

  const runStream = async (ep: ResolvedEndpoint, withImage: boolean): Promise<string> => {
    const payload: Record<string, unknown> = {
      model: ep.model,
      temperature: 0.2,
      max_tokens: 1400,
      stream: true,
      messages: [
        { role: 'system', content: ASK_SYSTEM_PROMPT },
        { role: 'user', content: withImage ? userContent : userText }
      ]
    }
    if (ep.baseUrl === DEFAULT_MAGPIE_BASE_URL) {
      payload.reasoning_effort = 'low'
    }
    let res = await streamChatCompletion({
      endpoint: fastBrainCompletionUrl(ep.baseUrl),
      headers: buildFastBrainHeaders(ep),
      bodyJson: JSON.stringify(payload),
      timeoutMs: ASK_TIMEOUT_MS,
      signal: input.signal,
      onDelta: input.onDelta
    })
    if (res.status === 400 && withImage) {
      payload.messages = [
        { role: 'system', content: ASK_SYSTEM_PROMPT },
        { role: 'user', content: userText }
      ]
      res = await streamChatCompletion({
        endpoint: fastBrainCompletionUrl(ep.baseUrl),
        headers: buildFastBrainHeaders(ep),
        bodyJson: JSON.stringify(payload),
        timeoutMs: ASK_TIMEOUT_MS,
        signal: input.signal,
        onDelta: input.onDelta
      })
    }
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`模型服务返回 HTTP ${res.status}`)
    }
    return res.text.trim()
  }

  try {
    const text = await runStream(resolved, attachImage)
    return { text, model: resolved.model }
  } catch (error) {
    input.signal?.throwIfAborted()
    if (resolved.source === 'saved' || resolved.source === 'ollama-auto') {
      throw error
    }
    const reason = error instanceof Error ? error.message : '请求失败'
    const fallback = await resolveOllamaFallback(`线上模型异常（${reason}）`)
    setCachedAutoEndpoint(fallback)
    input.onModel?.(fastBrainEndpointStatus(fallback))
    const text = await runStream(
      fallback,
      Boolean(input.screenshotBase64 && fallback.supportsVision)
    )
    return { text, model: fallback.model }
  }
}

/** Observe the target window and stream a screen-aware answer directly into Dive Island. */
export async function executeDiveAskMode(
  host: DiveExecutionHost,
  input: {
    prompt: string
    targetApp: string
    windowId?: number | null
    startedAt: number
    signal: AbortSignal
  }
): Promise<void> {
  host.setPhase('observing', `正在读取 ${input.targetApp} 画面与文本…`)
  let treeText = ''
  let windowTitle = input.targetApp
  let screenshotBase64: string | undefined
  let screenshotFormat: 'png' | 'jpeg' | undefined

  try {
    const snap = await callComputerSidecarSnapshot({
      app: input.targetApp,
      ...(input.windowId != null ? { windowId: input.windowId } : {}),
      screenshotFormat: 'jpeg',
      screenshotMaxEdge: 1280
    })
    input.signal.throwIfAborted()
    treeText = snap.snapshot.treeText
    windowTitle = snap.snapshot.window.title || input.targetApp
    screenshotBase64 = snap.screenshot?.data
    screenshotFormat = snap.screenshot?.format
  } catch {
    input.signal.throwIfAborted()
    const fallback = await captureMacScreenFallback()
    if (fallback) {
      screenshotBase64 = fallback.base64
      screenshotFormat = fallback.format
    }
  }

  if (!treeText && !screenshotBase64) {
    host.setError('无法读取当前窗口画面，请授予 macOS「辅助功能」与「屏幕录制」权限')
    return
  }

  host.beginAskAnswer(input.prompt, input.targetApp, windowTitle)
  let usedModel: string | null = null
  try {
    const result = await streamAskScreenAnswer({
      prompt: input.prompt,
      appName: input.targetApp,
      windowTitle,
      treeText,
      screenshotBase64,
      screenshotFormat,
      signal: input.signal,
      onModel: (status) => {
        usedModel = status.model
        const shortName = status.model?.split('/').pop() ?? '自动模型'
        host.setPhase('streaming', `看屏问答 · ${shortName}`)
      },
      onDelta: (delta) => host.appendAskDelta(delta, usedModel)
    })
    host.finishAskAnswer(result.model, null)
    host.pushAudit({
      mode: 'ask',
      prompt: input.prompt,
      engine: 'ask-stream',
      targetApp: input.targetApp,
      actionSummary: `看屏问答（${result.model.split('/').pop() ?? result.model}）`,
      status: 'ok',
      durationMs: Date.now() - input.startedAt
    })
    host.setPhase('idle', `已回答（来源：${input.targetApp}）`)
  } catch (error) {
    if (!input.signal.aborted) {
      const msg = error instanceof Error ? error.message : String(error)
      host.finishAskAnswer(usedModel, msg)
      throw error
    }
  }
}
