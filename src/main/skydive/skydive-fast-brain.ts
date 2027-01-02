import type { DiveFastModelStatus, DiveMode } from '../../shared/skydive/skydive-types'
import {
  DEFAULT_MAGPIE_BASE_URL,
  DEFAULT_OLLAMA_BASE_URL,
  discoverAllDiveProviders,
  discoverLocalMagpie,
  discoverLocalOllama,
  postChatCompletion
} from './skydive-magpie'
import {
  parseFastBrainJson,
  parseFastBrainToolCall,
  type FastBrainPlan
} from './skydive-fast-brain-parser'
import {
  clearFastModelConfig,
  decryptStoredApiKey,
  getCachedAutoEndpoint,
  getFastModelStatus,
  readStoredFastModel,
  resolveMagpieApiKey,
  saveFastModelConfig,
  setCachedAutoEndpoint,
  type ResolvedEndpoint
} from './skydive-fast-model-store'
import { resolveLanyProviderEndpoint } from './skydive-lany-providers'

export {
  clearFastModelConfig,
  getFastModelStatus,
  parseFastBrainJson,
  saveFastModelConfig,
  type FastBrainPlan
}

const PLAN_TIMEOUT_MS = 28_000
const VISION_HINT_RE =
  /(?:vl|vision|flash|gpt-4o|gpt-4\.1|gpt-5|gpt-6|gemini|claude|llava|minicpm-v|gemma3|pixtral|ui-tars)/iu

const PLANNER_SYSTEM_PROMPT = [
  'You are Lany Dive, a precision macOS desktop computer-use planner.',
  'Reply with ONE compact JSON object and NOTHING else.',
  'Coordinate rules:',
  '- Prefer `elementIndex` from the Accessibility Tree whenever a matching interactive control exists (zero drift).',
  '- When an element is visual-only (canvas, icon without label, web widget), use normalized window coordinates `normX`/`normY` in [0, 1000] relative to the TARGET WINDOW screenshot (0,0 = top-left of window; 1000,1000 = bottom-right).',
  '- For Chinese or multi-line text input, prefer `pasteText` or `setValue` over `typeText`.',
  '- If the previous step reported `suspected_noop` or `text_mismatch`, switch strategy (e.g. click parent container, use `normX`/`normY`, `pasteText`, or `pressKey`).',
  'Allowed JSON actions:',
  '- Guide mode ONLY: {"action":"guide","elementIndex":<int optional>,"normBox":[x1,y1,x2,y2 optional in 0..1000],"label":"<short>","reason":"<Chinese 1-line>"} or {"action":"done","message":"..."}',
  '- Code/bug/deep work handoff: {"action":"handoff","prompt":"<structured prompt>","reason":"<Chinese>"}',
  '- {"action":"launchApp","app":"<macOS app name>","reason":"<Chinese>"}',
  '- {"action":"click","elementIndex":<int optional>,"normX":<0..1000 optional>,"normY":<0..1000 optional>,"clickCount":<1|2 optional>,"mouseButton":"left|right optional","label":"<name>","reason":"<Chinese>"}',
  '- {"action":"setValue","elementIndex":<int>,"value":"<text>","label":"<field>","reason":"<Chinese>"}',
  '- {"action":"pasteText","elementIndex":<int optional>,"text":"<text>","label":"<field>","reason":"<Chinese>"}',
  '- {"action":"typeText","elementIndex":<int optional>,"text":"<text>","label":"<field>","reason":"<Chinese>"}',
  '- {"action":"pressKey","key":"<Return|Tab|Escape|Space|Backspace|ArrowDown|...>","reason":"<Chinese>"}',
  '- {"action":"hotkey","key":"<e.g. cmd+l, cmd+f, cmd+c>","reason":"<Chinese>"}',
  '- {"action":"scroll","direction":"up|down|left|right","elementIndex":<int optional>,"pages":<number optional>,"reason":"<Chinese>"}',
  '- {"action":"drag","fromElementIndex":<int optional>,"toElementIndex":<int optional>,"fromNormX":<0..1000 optional>,"fromNormY":<0..1000 optional>,"toNormX":<0..1000 optional>,"toNormY":<0..1000 optional>,"label":"<name>","reason":"<Chinese>"}',
  '- {"action":"wait","ms":<200..3000>,"reason":"<Chinese>"}',
  '- {"action":"done","message":"<Chinese short summary when task is finished>"}'
].join('\n')

export function discoverConfiguredMagpie(): ReturnType<typeof discoverLocalMagpie> {
  return discoverLocalMagpie(DEFAULT_MAGPIE_BASE_URL, resolveMagpieApiKey(readStoredFastModel()))
}

export function discoverConfiguredProviders(): ReturnType<typeof discoverAllDiveProviders> {
  return discoverAllDiveProviders(resolveMagpieApiKey(readStoredFastModel()))
}

export function fastBrainEndpointStatus(resolved: ResolvedEndpoint): DiveFastModelStatus {
  return {
    configured: true,
    baseUrl: resolved.baseUrl,
    model: resolved.model,
    source: resolved.source,
    providerLabel: resolved.providerLabel,
    fallbackReason: resolved.fallbackReason
  }
}

export function buildFastBrainHeaders(resolved: ResolvedEndpoint): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (resolved.apiKey) {
    headers.Authorization = `Bearer ${resolved.apiKey}`
  }
  return headers
}

export function fastBrainCompletionUrl(baseUrl: string): string {
  return baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`
}

export async function resolveOllamaFallback(reason: string): Promise<ResolvedEndpoint> {
  const local = await discoverLocalOllama(DEFAULT_OLLAMA_BASE_URL)
  const visionModels = local.models.filter((m) => m.supportsVision)
  const choice =
    visionModels.find((m) => /^(?:qwen(?:3|2\.5)-?vl|ui-tars)/iu.test(m.id)) ??
    visionModels[0] ??
    local.models[0]
  if (!choice) {
    throw new Error(
      `${reason}。请在左下角选择已配置模型，或在「手动配置」填写 OpenAI / Gemini / Ollama 接口`
    )
  }
  return {
    baseUrl: DEFAULT_OLLAMA_BASE_URL,
    model: choice.id,
    apiKey: '',
    supportsVision: choice.supportsVision,
    source: 'ollama-auto',
    providerLabel: 'Ollama',
    fallbackReason: reason
  }
}

export async function resolveEffectiveFastModel(): Promise<ResolvedEndpoint> {
  const stored = readStoredFastModel()
  if (stored?.baseUrl && stored.model) {
    let apiKey =
      stored.baseUrl === DEFAULT_MAGPIE_BASE_URL
        ? resolveMagpieApiKey(stored)
        : decryptStoredApiKey(stored)
    let providerLabel: string | null =
      stored.baseUrl === DEFAULT_MAGPIE_BASE_URL
        ? 'Magpie'
        : stored.baseUrl === DEFAULT_OLLAMA_BASE_URL
          ? 'Ollama'
          : null

    if (!apiKey && stored.baseUrl !== DEFAULT_OLLAMA_BASE_URL) {
      const inherited = await resolveLanyProviderEndpoint({
        baseUrl: stored.baseUrl,
        model: stored.model
      })
      if (inherited) {
        apiKey = inherited.apiKey
        providerLabel = inherited.providerLabel
      }
    }

    return {
      baseUrl: stored.baseUrl,
      model: stored.model,
      source: 'saved',
      providerLabel,
      supportsVision: stored.supportsVision ?? VISION_HINT_RE.test(stored.model),
      apiKey
    }
  }

  const cached = getCachedAutoEndpoint()
  if (cached) {
    return cached
  }

  const magpieKey = resolveMagpieApiKey(stored)
  const magpie = await discoverLocalMagpie(DEFAULT_MAGPIE_BASE_URL, magpieKey)
  const magpieChoice = magpie.models.find((item) => item.supportsVision) ?? magpie.models[0]
  if (magpieChoice) {
    const resolved: ResolvedEndpoint = {
      baseUrl: magpie.baseUrl,
      model: magpieChoice.id,
      apiKey: magpieKey,
      supportsVision: magpieChoice.supportsVision,
      source: 'magpie-auto',
      providerLabel: 'Magpie'
    }
    setCachedAutoEndpoint(resolved)
    return resolved
  }

  const lanyProvider = await resolveLanyProviderEndpoint()
  if (lanyProvider) {
    const resolved: ResolvedEndpoint = { ...lanyProvider, source: 'lany-provider' }
    setCachedAutoEndpoint(resolved)
    return resolved
  }

  const fallback = await resolveOllamaFallback('未检测到已配置的云端密钥或本机 Magpie')
  setCachedAutoEndpoint(fallback)
  return fallback
}

type PlanningInput = {
  prompt: string
  mode: DiveMode
  appName: string
  windowTitle: string
  windowSize: { width: number; height: number }
  treeText: string
  stepHistory?: string[]
  screenshotBase64?: string
  screenshotFormat?: 'png' | 'jpeg'
  signal?: AbortSignal
  onModel?: (status: DiveFastModelStatus) => void
}

export async function planNextDiveAction(input: PlanningInput): Promise<FastBrainPlan | null> {
  input.signal?.throwIfAborted()
  const resolved = await resolveEffectiveFastModel()
  input.signal?.throwIfAborted()
  input.onModel?.(fastBrainEndpointStatus(resolved))
  try {
    const plan = await requestPlan(input, resolved)
    if (!plan) {
      throw new Error('模型未返回有效动作')
    }
    return plan
  } catch (error) {
    input.signal?.throwIfAborted()
    if (resolved.source === 'saved' || resolved.source === 'ollama-auto') {
      throw error
    }
    const reason = error instanceof Error ? error.message : '请求失败'
    const local = await resolveOllamaFallback(`线上模型异常（${reason}）`)
    input.signal?.throwIfAborted()
    setCachedAutoEndpoint(local)
    input.onModel?.(fastBrainEndpointStatus(local))
    const plan = await requestPlan(input, local)
    if (!plan) {
      throw new Error('Ollama 未返回有效动作')
    }
    return plan
  }
}

async function requestPlan(
  input: PlanningInput,
  resolved: ResolvedEndpoint
): Promise<FastBrainPlan | null> {
  const historyBlock = input.stepHistory?.length
    ? `Completed Steps:\n${input.stepHistory.map((step, i) => `${i + 1}. ${step}`).join('\n')}`
    : 'Completed Steps: none'

  const userText = [
    `Mode: ${input.mode}`,
    `Target App: ${input.appName} (${input.windowTitle}, ${input.windowSize.width}x${input.windowSize.height}pt)`,
    `User Request: ${input.prompt}`,
    historyBlock,
    `Accessibility Tree:\n${input.treeText.slice(0, 8000) || '(AX tree unavailable; rely on normalized coordinates from window screenshot)'}`
  ].join('\n\n')

  const userContent: Record<string, unknown>[] = [{ type: 'text', text: userText }]
  const attachImage = Boolean(input.screenshotBase64 && resolved.supportsVision)
  if (attachImage && input.screenshotBase64) {
    const mime = input.screenshotFormat === 'png' ? 'image/png' : 'image/jpeg'
    userContent.push({
      type: 'image_url',
      image_url: { url: `data:${mime};base64,${input.screenshotBase64}` }
    })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), PLAN_TIMEOUT_MS)
  const onParentAbort = (): void => controller.abort()
  input.signal?.addEventListener('abort', onParentAbort, { once: true })

  try {
    const isMagpie = resolved.baseUrl === DEFAULT_MAGPIE_BASE_URL
    const send = async (withImage: boolean): Promise<{ status: number; bodyText: string }> => {
      const bodyPayload: Record<string, unknown> = {
        model: resolved.model,
        temperature: 0.1,
        max_tokens: 900,
        messages: [
          { role: 'system', content: PLANNER_SYSTEM_PROMPT },
          { role: 'user', content: withImage ? userContent : userText }
        ]
      }
      if (isMagpie) {
        bodyPayload.reasoning_effort = 'low'
      }
      return await postChatCompletion({
        timeoutMs: PLAN_TIMEOUT_MS,
        endpoint: fastBrainCompletionUrl(resolved.baseUrl),
        headers: buildFastBrainHeaders(resolved),
        bodyJson: JSON.stringify(bodyPayload),
        signal: controller.signal
      })
    }

    let res = await send(attachImage)
    if (res.status === 400 && attachImage) {
      res = await send(false)
    }
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status}`)
    }
    const payload = JSON.parse(res.bodyText) as {
      choices?: {
        message?: {
          content?: string
          tool_calls?: { function?: { name?: string; arguments?: string } }[]
        }
      }[]
    }
    const msg = payload.choices?.[0]?.message
    const firstTool = msg?.tool_calls?.[0]?.function
    if (firstTool?.name && firstTool.arguments) {
      const parsedTool = parseFastBrainToolCall(firstTool.name, firstTool.arguments)
      if (parsedTool) {
        return parsedTool
      }
    }
    return parseFastBrainJson(msg?.content ?? '')
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('推理超时（28s）')
    }
    if (error instanceof Error && error.message.startsWith('HTTP ')) {
      throw error
    }
    throw new Error('推理服务不可用，请检查模型配置或网络')
  } finally {
    clearTimeout(timeout)
    input.signal?.removeEventListener('abort', onParentAbort)
  }
}
