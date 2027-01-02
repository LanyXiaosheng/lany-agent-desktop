import type { DiveProviderModel } from '../../shared/skydive/skydive-types'
import {
  hasAntigravityChatApiKey,
  readAntigravityChatApiKey
} from '../antigravity/antigravity-chat-api-key-store'
import { hasDeepSeekApiKey, readDeepSeekApiKey } from '../deepseek/deepseek-api-key-store'
import { hasOpenAiSpeechApiKey, readOpenAiSpeechApiKey } from '../speech/openai-api-key-store'
import {
  hasOpenAiCompatibleSpeechProvider,
  readOpenAiCompatibleSpeechProvider
} from '../speech/openai-compatible-speech-provider-store'

export type LanyResolvedProviderEndpoint = {
  baseUrl: string
  model: string
  apiKey: string
  supportsVision: boolean
  providerLabel: string
}

const GEMINI_OPENAI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai'
const OPENAI_BASE_URL = 'https://api.openai.com/v1'
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
const DEEPSEEK_BASE_URL = 'https://api.deepseek.com/v1'

function envTrim(name: string): string | null {
  const value = process.env[name]?.trim()
  return value && !/[\r\n]/.test(value) ? value : null
}

function geminiEnvKey(): string | null {
  return envTrim('GEMINI_API_KEY') ?? envTrim('GOOGLE_API_KEY')
}

/**
 * Passively list already-configured Lany Agent & environment LLM providers so Dive works
 * out of the box without requiring a separate Magpie proxy or manual key re-entry.
 */
export async function discoverLanyConfiguredProviders(): Promise<DiveProviderModel[]> {
  const [hasGeminiSaved, hasOpenAiSaved, hasCompatSaved, hasDeepSeekSaved] = await Promise.all([
    hasAntigravityChatApiKey().catch(() => false),
    hasOpenAiSpeechApiKey().catch(() => false),
    hasOpenAiCompatibleSpeechProvider().catch(() => false),
    hasDeepSeekApiKey().catch(() => false)
  ])

  const models: DiveProviderModel[] = []

  if (hasGeminiSaved || geminiEnvKey()) {
    models.push({
      id: 'gemini-2.5-flash',
      displayName: 'Gemini 2.5 Flash',
      supportsVision: true,
      ownedBy: 'Google Gemini',
      provider: 'lany',
      baseUrl: GEMINI_OPENAI_BASE_URL,
      providerLabel: 'Lany · Gemini'
    })
  }

  if (hasOpenAiSaved || envTrim('OPENAI_API_KEY')) {
    models.push({
      id: 'gpt-4.1-mini',
      displayName: 'GPT-4.1 mini',
      supportsVision: true,
      ownedBy: 'OpenAI',
      provider: 'lany',
      baseUrl: envTrim('OPENAI_BASE_URL')?.replace(/\/+$/u, '') || OPENAI_BASE_URL,
      providerLabel: 'Lany · OpenAI'
    })
  }

  if (envTrim('OPENROUTER_API_KEY')) {
    models.push({
      id: 'google/gemini-2.5-flash',
      displayName: 'Gemini 2.5 Flash (OpenRouter)',
      supportsVision: true,
      ownedBy: 'OpenRouter',
      provider: 'lany',
      baseUrl: OPENROUTER_BASE_URL,
      providerLabel: 'OpenRouter'
    })
  }

  if (hasCompatSaved) {
    try {
      const compat = await readOpenAiCompatibleSpeechProvider()
      if (compat?.baseUrl) {
        const normalizedBase = compat.baseUrl
          .trim()
          .replace(/\/+$/u, '')
          .replace(/\/audio\/transcriptions$/iu, '')
        if (normalizedBase) {
          models.push({
            id: 'gpt-4o-mini',
            displayName: 'OpenAI 兼容接口 (默认视觉)',
            supportsVision: true,
            ownedBy: new URL(normalizedBase).host,
            provider: 'lany',
            baseUrl: normalizedBase,
            providerLabel: 'Lany · 兼容接口'
          })
        }
      }
    } catch {
      // Ignore unreadable sealed compat provider.
    }
  }

  if (hasDeepSeekSaved) {
    models.push({
      id: 'deepseek-chat',
      displayName: 'DeepSeek Chat (AX/文本)',
      supportsVision: false,
      ownedBy: 'DeepSeek',
      provider: 'lany',
      baseUrl: DEEPSEEK_BASE_URL,
      providerLabel: 'Lany · DeepSeek'
    })
  }

  return models
}

/** Resolve the live API key & endpoint for a Lany-managed provider (optionally matching baseUrl + model). */
export async function resolveLanyProviderEndpoint(preferred?: {
  baseUrl?: string
  model?: string
}): Promise<LanyResolvedProviderEndpoint | null> {
  const wantBase = preferred?.baseUrl?.trim().replace(/\/+$/u, '')
  const wantModel = preferred?.model?.trim()

  const tryGemini = async (): Promise<LanyResolvedProviderEndpoint | null> => {
    const key = (await readAntigravityChatApiKey().catch(() => null)) ?? geminiEnvKey()
    if (!key) {
      return null
    }
    return {
      baseUrl: GEMINI_OPENAI_BASE_URL,
      model: wantModel || 'gemini-2.5-flash',
      apiKey: key,
      supportsVision: true,
      providerLabel: 'Lany · Gemini'
    }
  }

  const tryOpenAi = async (): Promise<LanyResolvedProviderEndpoint | null> => {
    const key = (await readOpenAiSpeechApiKey().catch(() => null)) ?? envTrim('OPENAI_API_KEY')
    if (!key) {
      return null
    }
    return {
      baseUrl: envTrim('OPENAI_BASE_URL')?.replace(/\/+$/u, '') || OPENAI_BASE_URL,
      model: wantModel || 'gpt-4.1-mini',
      apiKey: key,
      supportsVision: true,
      providerLabel: 'Lany · OpenAI'
    }
  }

  const tryOpenRouter = async (): Promise<LanyResolvedProviderEndpoint | null> => {
    const key = envTrim('OPENROUTER_API_KEY')
    if (!key) {
      return null
    }
    return {
      baseUrl: OPENROUTER_BASE_URL,
      model: wantModel || 'google/gemini-2.5-flash',
      apiKey: key,
      supportsVision: true,
      providerLabel: 'OpenRouter'
    }
  }

  const tryDeepSeek = async (): Promise<LanyResolvedProviderEndpoint | null> => {
    const { apiKey } = await readDeepSeekApiKey().catch(() => ({ apiKey: null }))
    if (!apiKey) {
      return null
    }
    return {
      baseUrl: DEEPSEEK_BASE_URL,
      model: wantModel || 'deepseek-chat',
      apiKey,
      supportsVision: false,
      providerLabel: 'Lany · DeepSeek'
    }
  }

  if (wantBase === GEMINI_OPENAI_BASE_URL) {
    return await tryGemini()
  }
  if (wantBase === OPENAI_BASE_URL || (wantBase && wantBase === envTrim('OPENAI_BASE_URL'))) {
    return await tryOpenAi()
  }
  if (wantBase === OPENROUTER_BASE_URL) {
    return await tryOpenRouter()
  }
  if (wantBase === DEEPSEEK_BASE_URL) {
    return await tryDeepSeek()
  }
  if (wantBase) {
    try {
      const compat = await readOpenAiCompatibleSpeechProvider()
      const normalizedBase = compat?.baseUrl
        ?.trim()
        .replace(/\/+$/u, '')
        .replace(/\/audio\/transcriptions$/iu, '')
      if (compat && normalizedBase === wantBase) {
        return {
          baseUrl: normalizedBase,
          model: wantModel || 'gpt-4o-mini',
          apiKey: compat.apiKey,
          supportsVision: true,
          providerLabel: 'Lany · 兼容接口'
        }
      }
    } catch {
      // Ignore unreadable compat store.
    }
    return null
  }

  // Automatic fallback priority: Vision-capable first (Gemini -> OpenAI -> OpenRouter), then DeepSeek.
  return (
    (await tryGemini()) ?? (await tryOpenAi()) ?? (await tryOpenRouter()) ?? (await tryDeepSeek())
  )
}
