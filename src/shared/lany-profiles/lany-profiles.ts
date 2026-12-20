import './constants'
import { LANY_BROWSER_PARTITION } from '../browser/browser-session-partition'
import type { ExecutionHostId } from '../execution-host/execution-host'
import type { HostCopyCode } from '../host-copy/host-copy'
import type { LanyCloudCapabilities } from './lany-cloud-capabilities'
import type { LanyManagedAuthGateState } from './lany-managed-policy'

export const LANY_PROFILE_INDEX_SCHEMA_VERSION = 1
export const DEFAULT_LOCAL_LANY_PROFILE_ID = 'local-default'
export const DEFAULT_LOCAL_LANY_PROFILE_NAME = 'Personal'
export {
  LANY_PROFILE_AUTH_STATUS_CHANGED_CHANNEL,
  LANY_PROFILE_SIGN_IN_PROGRESS_CHANGED_CHANNEL
} from './lany-profile-channels'
const LEGACY_LANY_BROWSER_SESSION_PARTITION_PREFIX = 'persist:lany-browser-session-'

export type LanyProfileAvatar = {
  kind: 'initials'
  initials: string
  color: 'neutral'
}

export type LanyProfileKind = 'local' | 'cloud-linked'

export type LanyProfileCloudSummary = {
  cloudProfileId: string
  userId: string
  email: string
  displayName?: string
  activeOrgId?: string
  activeOrgName?: string
  linkedAt: number
  lastAgentCliLock?: {
    profileId: string
    userId: string
    cloudProfileId: string
    mode: 'not_governed' | 'member' | 'off' | 'remind' | 'auto' | 'unknown'
  }
  /** Persisted when a revoked/rejected session is cleared; cleared on sign-in or explicit sign-out. */
  unexpectedSignoutEventId?: string
}

export type LanyCloudOrgSummary = {
  orgId: string
  name: string
  role?: string
}

export type { LanyCloudCapabilities, LanyCloudCapabilityFlags } from './lany-cloud-capabilities'

export type LanyCloudSessionPersistence = 'none' | 'encrypted' | 'memory-only' | 'dev-plaintext'

export type LanyProfileAuthState = 'local' | 'unconfigured' | 'connected' | 'reconnect-required'

export type LanyProfileAuthStatus = {
  activeProfileId: string
  configured: boolean
  /** Configured Lany Agent Cloud sign-in origin (e.g. production or staging), when cloud auth is configured. */
  signInOrigin?: string
  state: LanyProfileAuthState
  persistence: LanyCloudSessionPersistence
  cloud?: LanyProfileCloudSummary
  organizations?: LanyCloudOrgSummary[]
  capabilities?: LanyCloudCapabilities
  managedGate?: LanyManagedAuthGateState
  credentialError?: string
  setupMessage?: string
}

export type LanyProfileSummary = {
  id: string
  name: string
  avatar: LanyProfileAvatar
  kind: LanyProfileKind
  createdAt: number
  updatedAt: number
  lastOpenedAt: number
  cloud?: LanyProfileCloudSummary
}

export type LanyProfileIndex = {
  schemaVersion: number
  activeProfileId: string
  profiles: LanyProfileSummary[]
}

export type LanyProfileListState = {
  activeProfileId: string
  profiles: LanyProfileSummary[]
}

export type LanyProfileListResult = LanyProfileListState & {
  // Gate the multi-profile switcher; default builds use one-profile account menus.
  multiProfileUi: boolean
}

export type CreateLocalLanyProfileArgs = {
  name?: string
}

export type CreateLocalLanyProfileResult = LanyProfileListState & {
  profile: LanyProfileSummary
}

export type CreateCloudLinkedLanyProfileArgs = {
  orgId?: string
  name?: string
}

export type SwitchLanyProfileArgs = {
  profileId: string
}

/** A committed switch or move always quits; relaunch-failed means the user must reopen Lany Agent. */
export type LanyProfileAppExit = 'relaunching' | 'relaunch-failed'

export type SwitchLanyProfileResult = {
  status: 'already-active' | LanyProfileAppExit
}

export type TransferLanyProfileProjectMode = 'move' | 'copy'

export type TransferLanyProfileProjectArgs = {
  sourceProfileId: string
  targetProfileId: string
  repoId: string
  mode: TransferLanyProfileProjectMode
}

export type FindLanyProfileProjectsByPathArgs = {
  path: string
  connectionId?: string | null
  executionHostId?: ExecutionHostId | null
  excludeProfileId?: string | null
}

export type LanyProfileProjectPresence = {
  profileId: string
  profileName: string
  profileKind: LanyProfileKind
  repoId: string
  repoName: string
}

export type FindLanyProfileProjectsByPathResult = {
  projects: LanyProfileProjectPresence[]
}

export type TransferLanyProfileProjectResult =
  | {
      status: 'transferred'
      mode: TransferLanyProfileProjectMode
      sourceProfileId: string
      targetProfileId: string
      sourceRepoId: string
      targetRepoId: string
      targetProjectId: string | null
      appExit?: LanyProfileAppExit
    }
  | {
      status: 'duplicate-target'
      sourceProfileId: string
      targetProfileId: string
      sourceRepoId: string
      duplicateRepoId: string
    }

/** A sign-in in flight; `link` is set only while the browser has not answered yet. */
export type LanyCloudSignInProgress = { link: string | null }

export type ConnectCurrentLanyProfileResult =
  | {
      status: 'connected'
      auth: LanyProfileAuthStatus
      activeProfileId: string
      profiles: LanyProfileSummary[]
    }
  | {
      status: 'unconfigured'
      auth: LanyProfileAuthStatus
    }
  | {
      status: 'cancelled'
      auth: LanyProfileAuthStatus
    }
  | {
      status: 'timed-out'
      auth: LanyProfileAuthStatus
    }
  | {
      status: 'failed'
      auth: LanyProfileAuthStatus
      error: string
      /** A HOST_COPY code for `error`, so a client can show it in its own language. */
      errorCode?: HostCopyCode
      errorParams?: Record<string, string>
    }

export type CreateCloudLinkedLanyProfileResult =
  | {
      status: 'created'
      auth: LanyProfileAuthStatus
      activeProfileId: string
      profiles: LanyProfileSummary[]
      profile: LanyProfileSummary
    }
  | {
      status: 'unconfigured' | 'reconnect-required'
      auth: LanyProfileAuthStatus
    }
  | {
      status: 'failed'
      auth: LanyProfileAuthStatus
      error: string
    }

export type SignOutCurrentLanyProfileResult = {
  status: 'signed-out'
  auth: LanyProfileAuthStatus
  activeProfileId: string
  profiles: LanyProfileSummary[]
}

export type SelectLanyProfileOrgArgs = {
  orgId: string
}

export type SelectLanyProfileOrgResult =
  | {
      status: 'selected'
      auth: LanyProfileAuthStatus
      activeProfileId: string
      profiles: LanyProfileSummary[]
    }
  | {
      status: 'unconfigured' | 'reconnect-required'
      auth: LanyProfileAuthStatus
    }
  | {
      status: 'failed'
      auth: LanyProfileAuthStatus
      error: string
    }

export type RefreshCurrentLanyProfileAuthResult =
  | {
      status: 'refreshed'
      auth: LanyProfileAuthStatus
      activeProfileId: string
      profiles: LanyProfileSummary[]
    }
  | {
      status: 'local' | 'unconfigured' | 'reconnect-required'
      auth: LanyProfileAuthStatus
    }
  | {
      status: 'failed'
      auth: LanyProfileAuthStatus
      error: string
    }

export function createDefaultLocalLanyProfile(now: number): LanyProfileSummary {
  return {
    id: DEFAULT_LOCAL_LANY_PROFILE_ID,
    name: DEFAULT_LOCAL_LANY_PROFILE_NAME,
    avatar: { kind: 'initials', initials: 'P', color: 'neutral' },
    kind: 'local',
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now
  }
}

function profilePartitionHash(value: string): string {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function getLanyProfileBrowserPartitionSegment(profileId: string): string {
  const safe = profileId.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 48) || 'profile'
  return `${safe}-${profilePartitionHash(profileId)}`
}

export function getLanyProfileBrowserDefaultPartition(profileId: string): string {
  if (profileId === DEFAULT_LOCAL_LANY_PROFILE_ID) {
    return LANY_BROWSER_PARTITION
  }
  return `persist:lany-profile-${getLanyProfileBrowserPartitionSegment(profileId)}-browser-default`
}

export function getLanyProfileBrowserSessionPartition(
  profileId: string,
  browserSessionProfileId: string
): string {
  if (profileId === DEFAULT_LOCAL_LANY_PROFILE_ID) {
    return `${LEGACY_LANY_BROWSER_SESSION_PARTITION_PREFIX}${browserSessionProfileId}`
  }
  return `persist:lany-profile-${getLanyProfileBrowserPartitionSegment(
    profileId
  )}-browser-session-${browserSessionProfileId}`
}
