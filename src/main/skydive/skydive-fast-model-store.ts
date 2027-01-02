import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app, safeStorage } from 'electron'
import type {
  DiveFastModelConfig,
  DiveFastModelSource,
  DiveFastModelStatus
} from '../../shared/skydive/skydive-types'
import { DEFAULT_MAGPIE_API_KEY, DEFAULT_MAGPIE_BASE_URL } from './skydive-magpie'

export type StoredFastModel = {
  baseUrl: string
  model: string
  supportsVision?: boolean
  magpieKey?: string
  encryptedApiKey?: string
  plainApiKey?: string
}

export type ResolvedEndpoint = {
  baseUrl: string
  model: string
  apiKey: string
  supportsVision: boolean
  source: Exclude<DiveFastModelSource, null>
  providerLabel?: string | null
  fallbackReason?: string
}

let cachedAuto: { resolved: ResolvedEndpoint | null; checkedAtMs: number } | null = null

export function getCachedAutoEndpoint(): ResolvedEndpoint | null {
  if (cachedAuto?.resolved && Date.now() - cachedAuto.checkedAtMs < 20_000) {
    return cachedAuto.resolved
  }
  return null
}

export function setCachedAutoEndpoint(resolved: ResolvedEndpoint | null): void {
  cachedAuto = resolved ? { resolved, checkedAtMs: Date.now() } : null
}

function configPath(): string {
  return join(app.getPath('userData'), 'skydive', 'fast-model.json')
}

export function readStoredFastModel(): StoredFastModel | null {
  const path = configPath()
  if (!existsSync(path)) {
    return null
  }
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<StoredFastModel>
    if (typeof parsed.baseUrl !== 'string' || typeof parsed.model !== 'string') {
      return null
    }
    return {
      baseUrl: parsed.baseUrl.trim(),
      model: parsed.model.trim(),
      supportsVision:
        typeof parsed.supportsVision === 'boolean' ? parsed.supportsVision : undefined,
      magpieKey: typeof parsed.magpieKey === 'string' ? parsed.magpieKey : undefined,
      encryptedApiKey:
        typeof parsed.encryptedApiKey === 'string' ? parsed.encryptedApiKey : undefined,
      plainApiKey: typeof parsed.plainApiKey === 'string' ? parsed.plainApiKey : undefined
    }
  } catch {
    return null
  }
}

export function decryptStoredApiKey(stored: StoredFastModel): string {
  if (stored.encryptedApiKey && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(stored.encryptedApiKey, 'base64'))
    } catch {
      return ''
    }
  }
  return stored.plainApiKey ?? ''
}

export function resolveMagpieApiKey(stored: StoredFastModel | null): string {
  return (
    (stored?.baseUrl === DEFAULT_MAGPIE_BASE_URL && decryptStoredApiKey(stored)) ||
    (stored?.magpieKey &&
      decryptStoredApiKey({
        ...stored,
        encryptedApiKey: stored.magpieKey,
        plainApiKey: undefined
      })) ||
    DEFAULT_MAGPIE_API_KEY
  )
}

export function getFastModelStatus(): DiveFastModelStatus {
  const stored = readStoredFastModel()
  if (stored && stored.baseUrl && stored.model) {
    return { configured: true, baseUrl: stored.baseUrl, model: stored.model, source: 'saved' }
  }
  if (cachedAuto?.resolved) {
    return {
      configured: true,
      baseUrl: cachedAuto.resolved.baseUrl,
      model: cachedAuto.resolved.model,
      source: cachedAuto.resolved.source,
      providerLabel: cachedAuto.resolved.providerLabel,
      fallbackReason: cachedAuto.resolved.fallbackReason
    }
  }
  return { configured: false, baseUrl: null, model: null, source: null }
}

export function saveFastModelConfig(input: DiveFastModelConfig): DiveFastModelStatus {
  const baseUrl = input.baseUrl.trim().replace(/\/+$/u, '')
  const model = input.model.trim()
  const existing = readStoredFastModel()
  const rawKey = input.apiKey.trim()
  const next: StoredFastModel = { baseUrl, model, supportsVision: input.supportsVision }
  const magpieKey =
    existing?.baseUrl === DEFAULT_MAGPIE_BASE_URL ? existing.encryptedApiKey : existing?.magpieKey
  if (baseUrl !== DEFAULT_MAGPIE_BASE_URL) {
    next.magpieKey = magpieKey
  } else if (!rawKey && magpieKey) {
    next.encryptedApiKey = magpieKey
  }
  if (rawKey) {
    if (safeStorage.isEncryptionAvailable()) {
      next.encryptedApiKey = safeStorage.encryptString(rawKey).toString('base64')
    } else {
      next.plainApiKey = rawKey
    }
  } else if (existing && existing.baseUrl === baseUrl) {
    next.encryptedApiKey = existing.encryptedApiKey
    next.plainApiKey = existing.plainApiKey
  }
  const target = configPath()
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, JSON.stringify(next, null, 2), { mode: 0o600 })
  cachedAuto = null
  return { configured: Boolean(baseUrl && model), baseUrl, model, source: 'saved' }
}

export function clearFastModelConfig(): DiveFastModelStatus {
  const target = configPath()
  const current = readStoredFastModel()
  if (current?.baseUrl === DEFAULT_MAGPIE_BASE_URL) {
    writeFileSync(target, JSON.stringify({ ...current, model: '' }), { mode: 0o600 })
  } else if (current?.magpieKey) {
    writeFileSync(
      target,
      JSON.stringify({
        baseUrl: DEFAULT_MAGPIE_BASE_URL,
        model: '',
        encryptedApiKey: current.magpieKey
      }),
      { mode: 0o600 }
    )
  } else if (existsSync(target)) {
    unlinkSync(target)
  }
  cachedAuto = null
  return { configured: false, baseUrl: null, model: null, source: null }
}
