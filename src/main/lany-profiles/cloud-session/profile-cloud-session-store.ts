import { existsSync, readFileSync, rmSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { englishTranslate } from '../../../shared/i18n/english-translate'
import { getRuntimeDesktopSurface } from '../../runtime/construction/runtime-desktop-surface'
import { getSecretStore } from '../../../shared/secure-storage/secret-store'
import {
  LanyCloudSessionStorageRefusedError,
  sealedStorageRefusal
} from './profile-cloud-session-sealing'
import { isUnreadableError, writeSecureJsonFile } from '../../../shared/secure-storage/secure-file'
import type {
  LanyCloudCapabilities,
  LanyCloudOrgSummary,
  LanyCloudSessionPersistence
} from '../../../shared/lany-profiles/lany-profiles'
import { getLanyProfileDirectory } from '../profile-storage-paths'
import { allowsPlaintextLanyCloudSession } from '../cloud-auth/profile-cloud-auth-config'
import {
  decodeStoredLanyCloudSession,
  sealedSessionFormat,
  type PersistedEncryptedSession,
  type PersistedPlaintextSession
} from './profile-cloud-session-codec'
import { observeActiveTeamSession } from '../cloud-auth/active-team-capabilities'
import type { LanyCloudWakeToken } from './profile-cloud-session-exchange'

export type LanyCloudSession = {
  accessToken: string
  refreshToken: string
  expiresAt: number
  capabilities: LanyCloudCapabilities
  organizations?: LanyCloudOrgSummary[]
  /** Whose tokens these are, so a profile linked to someone else never uses them. Absent on older files. */
  identity?: LanyCloudSessionIdentity
  /** The last refresh's wake token, kept so a launch can dial before the next refresh. */
  wakeToken?: LanyCloudWakeToken
}

export type LanyCloudSessionIdentity = { userId: string; cloudProfileId: string }

export type LanyCloudSessionReadResult =
  | { status: 'found'; session: LanyCloudSession; persistence: LanyCloudSessionPersistence }
  | { status: 'missing'; persistence: 'none' }
  | { status: 'decrypt-failed'; persistence: 'none'; error: string }
  /** Unlike decrypt-failed, unreadable proves nothing and must not authorize replacement. */
  | { status: 'unreadable'; persistence: 'none'; error: string }

type CachedLanyCloudSession = {
  session: LanyCloudSession
  persistence: Exclude<LanyCloudSessionPersistence, 'none'>
}

const memorySessions = new Map<string, CachedLanyCloudSession>()
export const MAX_MEMORY_CLOUD_SESSIONS = 64

function rememberMemorySession(key: string, session: CachedLanyCloudSession): void {
  memorySessions.delete(key)
  memorySessions.set(key, session)
  while (memorySessions.size > MAX_MEMORY_CLOUD_SESSIONS) {
    const oldest = memorySessions.keys().next()
    if (oldest.done || oldest.value === key) {
      break
    }
    memorySessions.delete(oldest.value)
  }
}

export function lanyCloudSessionKey(profileId: string, userDataPath: string): string {
  return `${userDataPath}\0${profileId}`
}

export function getLanyCloudSessionPath(profileId: string, userDataPath: string): string {
  return join(getLanyProfileDirectory(profileId, userDataPath), 'account-session.json.enc')
}

// Disk may hold spent tokens: retry unsaved rotations on reads/quit until saved or superseded.
const unsavedRotations = new Map<
  string,
  { profileId: string; userDataPath: string; session: LanyCloudSession }
>()

function writeLanyCloudSession(
  profileId: string,
  userDataPath: string,
  session: LanyCloudSession,
  requireSealed = false
): LanyCloudSessionPersistence {
  const cacheKey = lanyCloudSessionKey(profileId, userDataPath)
  const secrets = getSecretStore()
  // Checked at write time: the store can change while a remote sign-in waits on the browser.
  const refusal = requireSealed ? sealedStorageRefusal(secrets) : null
  if (refusal) {
    throw new LanyCloudSessionStorageRefusedError(refusal)
  }
  if (secrets.isEncryptionAvailable()) {
    const encrypted: PersistedEncryptedSession = {
      version: 1,
      format: sealedSessionFormat(secrets),
      savedAt: Date.now(),
      ciphertext: secrets.encryptString(JSON.stringify(session)).toString('base64')
    }
    writeSecureJsonFile(getLanyCloudSessionPath(profileId, userDataPath), encrypted)
    rememberMemorySession(cacheKey, { session, persistence: 'encrypted' })
    return 'encrypted'
  }

  if (allowsPlaintextLanyCloudSession()) {
    const plaintext: PersistedPlaintextSession = {
      version: 1,
      format: 'dev-plaintext-v1',
      savedAt: Date.now(),
      session
    }
    writeSecureJsonFile(getLanyCloudSessionPath(profileId, userDataPath), plaintext)
    rememberMemorySession(cacheKey, { session, persistence: 'dev-plaintext' })
    return 'dev-plaintext'
  }

  // Production refresh tokens must not fall back to plaintext; retain them in memory until restart.
  rememberMemorySession(cacheKey, { session, persistence: 'memory-only' })
  return 'memory-only'
}

export function saveLanyCloudSession(
  profileId: string,
  userDataPath: string,
  session: LanyCloudSession,
  options: { spentOnFailure?: boolean; requireSealed?: boolean } = {}
): LanyCloudSessionPersistence {
  const key = lanyCloudSessionKey(profileId, userDataPath)
  try {
    const persistence = writeLanyCloudSession(
      profileId,
      userDataPath,
      session,
      options.requireSealed
    )
    unsavedRotations.delete(key)
    observeActiveTeamSession(userDataPath, profileId, session)
    return persistence
  } catch (error) {
    if (!options.spentOnFailure) {
      throw error
    }
    // Losing rotated tokens would replay spent disk tokens and risk revoking the family.
    unsavedRotations.set(key, { profileId, userDataPath, session })
    observeActiveTeamSession(userDataPath, profileId, session)
    try {
      rmSync(getLanyCloudSessionPath(profileId, userDataPath), { force: true })
    } catch {
      // A spent token left on disk costs one sign-in after restart, never a loop.
    }
    return 'memory-only'
  }
}

function retryUnsavedRotation(key: string): void {
  const unsaved = unsavedRotations.get(key)
  if (!unsaved) {
    return
  }
  try {
    writeLanyCloudSession(unsaved.profileId, unsaved.userDataPath, unsaved.session)
    unsavedRotations.delete(key)
  } catch {
    // Retry unsaved rotation on the next read or quit flush.
  }
}

export function flushUnsavedLanyCloudSessions(): void {
  for (const key of unsavedRotations.keys()) {
    retryUnsavedRotation(key)
  }
}

export function readLanyCloudSession(
  profileId: string,
  userDataPath: string
): LanyCloudSessionReadResult {
  const cacheKey = lanyCloudSessionKey(profileId, userDataPath)
  retryUnsavedRotation(cacheKey)
  const unsaved = unsavedRotations.get(cacheKey)
  if (unsaved) {
    return { status: 'found', session: unsaved.session, persistence: 'memory-only' }
  }
  const memorySession = memorySessions.get(cacheKey)
  if (memorySession) {
    memorySessions.delete(cacheKey)
    memorySessions.set(cacheKey, memorySession)
    return {
      status: 'found',
      session: memorySession.session,
      persistence: memorySession.persistence
    }
  }

  const path = getLanyCloudSessionPath(profileId, userDataPath)
  if (!existsSync(path)) {
    return { status: 'missing', persistence: 'none' }
  }

  try {
    const result = decodeStoredLanyCloudSession(readFileSync(path, 'utf-8'))
    if (result.status === 'found' && result.persistence !== 'none') {
      rememberMemorySession(cacheKey, { session: result.session, persistence: result.persistence })
    }
    return result
  } catch (error) {
    const translate = getRuntimeDesktopSurface().translateNotification ?? englishTranslate
    if (isUnreadableError(error)) {
      return {
        status: 'unreadable',
        persistence: 'none',
        error: translate(
          'lanyProfiles.session.errors.readFailed',
          'Cannot read the saved Lany Agent account session: the read failed.'
        )
      }
    }
    return {
      status: 'decrypt-failed',
      persistence: 'none',
      error: translate(
        'lanyProfiles.session.errors.decryptFailed',
        'Could not decrypt saved Lany Agent account session.'
      )
    }
  }
}

export async function readStoredTeamPolicySession(
  profileId: string,
  userDataPath: string
): Promise<LanyCloudSession | undefined> {
  try {
    const contents = await readFile(getLanyCloudSessionPath(profileId, userDataPath), 'utf-8')
    const result = decodeStoredLanyCloudSession(contents)
    return result.status === 'found' ? result.session : undefined
  } catch {
    return undefined
  }
}

export function clearLanyCloudSession(profileId: string, userDataPath: string): void {
  const key = lanyCloudSessionKey(profileId, userDataPath)
  unsavedRotations.delete(key)
  memorySessions.delete(key)
  observeActiveTeamSession(userDataPath, profileId, undefined)
  rmSync(getLanyCloudSessionPath(profileId, userDataPath), { force: true })
}
