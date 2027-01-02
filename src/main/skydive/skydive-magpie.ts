import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import type {
  DiveMagpieDiscovery,
  DiveMagpieModel,
  DiveProvidersDiscovery
} from '../../shared/skydive/skydive-types'

export const DEFAULT_MAGPIE_BASE_URL = 'http://127.0.0.1:3425/v1'
export const DEFAULT_MAGPIE_API_KEY = 'magpie'
export const DEFAULT_OLLAMA_BASE_URL = 'http://127.0.0.1:11434/v1'

const PROBE_TIMEOUT_MS = 1600

export function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase()
    return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]'
  } catch {
    return false
  }
}

export type DirectHttpResult = {
  status: number
  bodyText: string
}

/** Direct Node HTTP(S) transport that bypasses system proxies for loopback gateways (Magpie/Ollama). */
export function directHttpRequest(input: {
  url: string
  method: 'GET' | 'POST'
  headers?: Record<string, string>
  body?: string
  timeoutMs: number
  signal?: AbortSignal
}): Promise<DirectHttpResult> {
  return new Promise((resolve, reject) => {
    let parsed: URL
    try {
      parsed = new URL(input.url)
    } catch (error) {
      reject(error)
      return
    }
    const transport = parsed.protocol === 'https:' ? httpsRequest : httpRequest
    const req = transport(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        path: `${parsed.pathname}${parsed.search}`,
        method: input.method,
        headers: input.headers,
        timeout: input.timeoutMs
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer | string) => {
          chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
        })
        res.on('end', () => {
          resolve({ status: res.statusCode ?? 0, bodyText: Buffer.concat(chunks).toString('utf8') })
        })
      }
    )
    const onAbort = (): void => {
      req.destroy(new Error('Request aborted'))
    }
    if (input.signal) {
      if (input.signal.aborted) {
        req.destroy(new Error('Request aborted'))
        reject(new Error('Request aborted'))
        return
      }
      input.signal.addEventListener('abort', onAbort, { once: true })
    }
    req.on('timeout', () => req.destroy(new Error(`Timeout after ${input.timeoutMs}ms`)))
    req.on('error', (error) => {
      input.signal?.removeEventListener('abort', onAbort)
      reject(error)
    })
    req.on('close', () => input.signal?.removeEventListener('abort', onAbort))
    if (input.body) {
      req.write(input.body)
    }
    req.end()
  })
}

/** Post a chat completion payload, bypassing Clash/Surge proxy for loopback endpoints. */
export async function postChatCompletion(input: {
  endpoint: string
  headers: Record<string, string>
  bodyJson: string
  timeoutMs: number
  signal?: AbortSignal
}): Promise<DirectHttpResult> {
  if (isLoopbackUrl(input.endpoint)) {
    return await directHttpRequest({
      url: input.endpoint,
      method: 'POST',
      headers: {
        ...input.headers,
        'Content-Length': String(Buffer.byteLength(input.bodyJson, 'utf8'))
      },
      body: input.bodyJson,
      timeoutMs: input.timeoutMs,
      signal: input.signal
    })
  }
  const response = await fetch(input.endpoint, {
    method: 'POST',
    headers: input.headers,
    body: input.bodyJson,
    signal: input.signal
  })
  return { status: response.status, bodyText: await response.text() }
}

type RawModel = {
  id?: unknown
  name?: unknown
  display_name?: unknown
  owned_by?: unknown
  modalities?: { input?: unknown }
}

function parseModel(raw: RawModel): DiveMagpieModel | null {
  const idVal = typeof raw.id === 'string' ? raw.id : typeof raw.name === 'string' ? raw.name : ''
  const id = idVal.trim()
  if (!id) {
    return null
  }
  const displayName =
    typeof raw.display_name === 'string' && raw.display_name.trim()
      ? raw.display_name.trim()
      : typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim()
        : id
  const inputs = Array.isArray(raw.modalities?.input) ? raw.modalities.input : []
  const supportsVision = inputs.length
    ? inputs.includes('image')
    : /(?:vl|vision|flash|gpt-5|gpt-6|gemini|claude|llava|minicpm-v|gemma3|pixtral)/iu.test(id)
  return {
    id,
    displayName,
    supportsVision,
    ownedBy: typeof raw.owned_by === 'string' ? raw.owned_by : null
  }
}

function scoreModel(model: DiveMagpieModel): number {
  const lower = model.id.toLowerCase()
  let score = model.supportsVision ? 100 : 0
  if (lower.includes('deepseek') && lower.includes('flash')) {
    score += 90
  } else if (lower.includes('qwen3-vl') || lower.includes('qwen2.5vl')) {
    score += 85
  } else if (lower.includes('flash') || lower.includes('mini')) {
    score += 55
  } else if (lower.includes('vl') || lower.includes('vision')) {
    score += 45
  }
  if (lower.startsWith('auto/')) {
    score += 15
  }
  return score
}

/** Probe a local Magpie gateway (default 127.0.0.1:3425/v1) and return ranked models. */
export async function discoverLocalMagpie(
  baseUrl = DEFAULT_MAGPIE_BASE_URL,
  apiKey = ''
): Promise<DiveMagpieDiscovery> {
  const normalizedBase = baseUrl.trim().replace(/\/+$/u, '') || DEFAULT_MAGPIE_BASE_URL
  const modelsUrl = normalizedBase.endsWith('/models') ? normalizedBase : `${normalizedBase}/models`
  const token =
    apiKey.trim() || (normalizedBase === DEFAULT_MAGPIE_BASE_URL ? DEFAULT_MAGPIE_API_KEY : '')

  try {
    const res = await directHttpRequest({
      url: modelsUrl,
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      timeoutMs: PROBE_TIMEOUT_MS
    })
    if (res.status < 200 || res.status >= 300) {
      return {
        available: false,
        baseUrl: normalizedBase,
        models: [],
        recommendedModelId: null,
        error: `Magpie HTTP ${res.status}`
      }
    }
    const parsed = JSON.parse(res.bodyText) as { data?: RawModel[] }
    const models = (Array.isArray(parsed.data) ? parsed.data : [])
      .map(parseModel)
      .filter((item): item is DiveMagpieModel => item !== null)
    models.sort((a, b) => scoreModel(b) - scoreModel(a))
    return {
      available: models.length > 0,
      baseUrl: normalizedBase,
      models,
      recommendedModelId: models[0]?.id ?? null,
      error: models.length > 0 ? null : 'Magpie 未返回可用模型'
    }
  } catch (error) {
    return {
      available: false,
      baseUrl: normalizedBase,
      models: [],
      recommendedModelId: null,
      error: error instanceof Error ? error.message : '本机未运行 Magpie'
    }
  }
}

/** Probe local Ollama (default 127.0.0.1:11434) via /api/tags for offline Mac fallback models. */
export async function discoverLocalOllama(
  baseUrl = DEFAULT_OLLAMA_BASE_URL
): Promise<DiveMagpieDiscovery> {
  const normalizedBase = baseUrl.trim().replace(/\/+$/u, '') || DEFAULT_OLLAMA_BASE_URL
  const origin = normalizedBase.replace(/\/v1$/u, '')
  try {
    const res = await directHttpRequest({
      url: `${origin}/api/tags`,
      method: 'GET',
      timeoutMs: PROBE_TIMEOUT_MS
    })
    if (res.status < 200 || res.status >= 300) {
      return {
        available: false,
        baseUrl: normalizedBase,
        models: [],
        recommendedModelId: null,
        error: `Ollama HTTP ${res.status}`
      }
    }
    const parsed = JSON.parse(res.bodyText) as { models?: RawModel[] }
    const models = (Array.isArray(parsed.models) ? parsed.models : [])
      .map(parseModel)
      .filter((item): item is DiveMagpieModel => item !== null && !/cloud/iu.test(item.id))
    models.sort((a, b) => scoreModel(b) - scoreModel(a))
    return {
      available: models.length > 0,
      baseUrl: normalizedBase,
      models,
      recommendedModelId: models[0]?.id ?? null,
      error: models.length > 0 ? null : 'Ollama 已启动，尚未拉取模型'
    }
  } catch {
    return {
      available: false,
      baseUrl: normalizedBase,
      models: [],
      recommendedModelId: null,
      error: '本机未启动 Ollama（127.0.0.1:11434）'
    }
  }
}

import { discoverLanyConfiguredProviders } from './skydive-lany-providers'

/** Discover Lany saved providers, local Magpie router, and local Ollama in parallel. */
export async function discoverAllDiveProviders(
  magpieApiKey = DEFAULT_MAGPIE_API_KEY
): Promise<DiveProvidersDiscovery> {
  const [lany, magpie, ollama] = await Promise.all([
    discoverLanyConfiguredProviders(),
    discoverLocalMagpie(DEFAULT_MAGPIE_BASE_URL, magpieApiKey),
    discoverLocalOllama(DEFAULT_OLLAMA_BASE_URL)
  ])
  const bestLany = lany.find((item) => item.supportsVision) ?? lany[0]
  const recommended =
    magpie.available && magpie.models[0]
      ? {
          ...magpie.models[0],
          provider: 'magpie' as const,
          baseUrl: magpie.baseUrl,
          providerLabel: 'Magpie',
          recommended: true
        }
      : bestLany
        ? { ...bestLany, recommended: true }
        : ollama.available && ollama.models[0]
          ? {
              ...ollama.models[0],
              provider: 'ollama' as const,
              baseUrl: ollama.baseUrl,
              providerLabel: 'Ollama',
              recommended: true
            }
          : null
  return { lany, magpie, ollama, recommended }
}
