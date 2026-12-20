import type { StateCreator } from 'zustand'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import type {
  LanyCloudSignInProgress,
  LanyProfileAuthStatus,
  LanyProfileSummary,
  SwitchLanyProfileResult,
  TransferLanyProfileProjectArgs,
  TransferLanyProfileProjectResult
} from '../../../../../shared/lany-profiles/lany-profiles'
import type { AppState } from '../../types'
import { deferAsyncActions } from '../../lazy-async-slice-actions'
import type { LanyProfilesAuthActions } from './lany-profiles-auth-actions'

export type LanyProfilesSlice = LanyProfilesAuthActions & {
  lanyProfiles: LanyProfileSummary[]
  activeLanyProfileId: string | null
  lanyProfileAuthStatus: LanyProfileAuthStatus | null
  lanyProfileAuthStatusError: string | null
  lanyProfileAuthStatusLoading: boolean
  lanyProfileSignInProgress: LanyCloudSignInProgress | null
  lanyProfilesMultiProfileUi: boolean
  lanyProfilesLoading: boolean
  lanyProfileSwitching: boolean
  fetchLanyProfiles: () => Promise<void>
  fetchLanyProfileAuthStatus: (
    reason?: 'initial' | 'retry' | 'refresh' | 'mount'
  ) => Promise<LanyProfileAuthStatus | null>
  createLocalLanyProfile: (name?: string) => Promise<LanyProfileSummary | null>
  switchLanyProfile: (profileId: string) => Promise<SwitchLanyProfileResult | null>
  transferLanyProfileProject: (
    args: TransferLanyProfileProjectArgs
  ) => Promise<TransferLanyProfileProjectResult | null>
}

function formatAuthStatusError(err: unknown): string {
  return (
    readIpcErrorDetail(err) ??
    translate(
      'auto.store.slices.lany.profiles.authStatusFailed',
      'Could not verify your organization sign-in status.'
    )
  )
}

// Auth actions never reject; a chunk that fails to load settles to their failure result with feedback.
function authActionLoadFailure(error: unknown): null {
  console.error('Failed to load Lany Agent profile auth actions:', error)
  toast.error(
    translate('auto.store.slices.lany.profiles.33290e88ed', 'Failed to connect profile'),
    {
      description: readIpcErrorDetail(error) ?? String(error)
    }
  )
  return null
}

// Main pushes session and team-policy changes as forced reads, so a surface mount just after a good read reuses it.
const MOUNT_READ_FRESH_MS = 60_000

const createAuthStatusReader: StateCreator<
  AppState,
  [],
  [],
  LanyProfilesSlice['fetchLanyProfileAuthStatus']
> = (set, get) => {
  let pending: Promise<LanyProfileAuthStatus | null> | null = null
  let readAt = Number.NEGATIVE_INFINITY

  return (reason = 'refresh') => {
    const { lanyProfileAuthStatus, lanyProfileAuthStatusError } = get()
    if (reason === 'initial' && (lanyProfileAuthStatus || lanyProfileAuthStatusError)) {
      return Promise.resolve(lanyProfileAuthStatus)
    }
    if (
      reason === 'mount' &&
      lanyProfileAuthStatus &&
      !lanyProfileAuthStatusError &&
      Date.now() - readAt < MOUNT_READ_FRESH_MS
    ) {
      return Promise.resolve(lanyProfileAuthStatus)
    }
    // Gate mounts and retries share a read. An auth-change notification needs a fresh snapshot.
    if (pending && reason !== 'refresh') {
      return pending
    }
    const request = Promise.resolve()
      .then(() => window.api.lanyProfiles.authStatus())
      .then((status) => {
        if (pending === request) {
          readAt = Date.now()
          set({ lanyProfileAuthStatus: status, lanyProfileAuthStatusError: null })
        }
        return status
      })
      .catch((err: unknown) => {
        if (pending === request) {
          console.error('Failed to fetch Lany Agent profile auth status:', err)
          set({ lanyProfileAuthStatusError: formatAuthStatusError(err) })
        }
        return null
      })
      .finally(() => {
        if (pending === request) {
          pending = null
          set({ lanyProfileAuthStatusLoading: false })
        }
      })
    pending = request
    set({ lanyProfileAuthStatusLoading: true })
    return request
  }
}

export const createLanyProfilesSlice: StateCreator<AppState, [], [], LanyProfilesSlice> = (
  set,
  get,
  api
) => ({
  lanyProfiles: [],
  activeLanyProfileId: null,
  lanyProfileAuthStatus: null,
  lanyProfileAuthStatusError: null,
  lanyProfileAuthStatusLoading: false,
  lanyProfileSignInProgress: null,
  lanyProfilesMultiProfileUi: false,
  lanyProfilesLoading: false,
  lanyProfileSwitching: false,

  fetchLanyProfiles: async () => {
    set({ lanyProfilesLoading: true })
    try {
      const [state] = await Promise.all([
        window.api.lanyProfiles.list(),
        get().fetchLanyProfileAuthStatus('initial')
      ])
      set({
        activeLanyProfileId: state.activeProfileId,
        lanyProfiles: state.profiles,
        lanyProfilesMultiProfileUi: state.multiProfileUi
      })
    } catch (err) {
      console.error('Failed to fetch Lany Agent profiles:', err)
    } finally {
      set({ lanyProfilesLoading: false })
    }
  },

  fetchLanyProfileAuthStatus: createAuthStatusReader(set, get, api),

  createLocalLanyProfile: async (name) => {
    try {
      const state = await window.api.lanyProfiles.createLocal({ name })
      set({
        activeLanyProfileId: state.activeProfileId,
        lanyProfiles: state.profiles
      })
      void get().fetchLanyProfileAuthStatus()
      return state.profile
    } catch (err) {
      console.error('Failed to create Lany Agent profile:', err)
      toast.error(
        translate('auto.store.slices.lany.profiles.612f7f6861', 'Failed to create profile'),
        {
          description: readIpcErrorDetail(err) ?? String(err)
        }
      )
      return null
    }
  },

  // Sign-in, sign-out and org actions run on user request, so their code loads on first call.
  ...deferAsyncActions(
    () =>
      import('./lany-profiles-auth-actions').then((m) =>
        m.createLanyProfilesAuthActions(set, get, api)
      ),
    [
      'createCloudLinkedLanyProfile',
      'connectCurrentLanyProfile',
      'refreshCurrentLanyProfileAuth',
      'signOutCurrentLanyProfile',
      'selectLanyProfileOrg'
    ],
    {
      createCloudLinkedLanyProfile: authActionLoadFailure,
      connectCurrentLanyProfile: authActionLoadFailure,
      refreshCurrentLanyProfileAuth: authActionLoadFailure,
      signOutCurrentLanyProfile: authActionLoadFailure,
      selectLanyProfileOrg: authActionLoadFailure
    }
  ),

  switchLanyProfile: async (profileId) => {
    if (!profileId || profileId === get().activeLanyProfileId) {
      return { status: 'already-active' }
    }
    set({ lanyProfileSwitching: true })
    try {
      const result = await window.api.lanyProfiles.switchProfile({ profileId })
      if (result?.status !== 'relaunching' && result?.status !== 'relaunch-failed') {
        // Only a committed switch locks the switcher; stale already-active answers must unlock it.
        set({ lanyProfileSwitching: false })
      }
      return result
    } catch (err) {
      console.error('Failed to switch Lany Agent profile:', err)
      set({ lanyProfileSwitching: false })
      toast.error(
        translate('auto.store.slices.lany.profiles.7d4bc516ee', 'Failed to switch profile'),
        {
          description: readIpcErrorDetail(err) ?? String(err)
        }
      )
      return null
    }
  },

  transferLanyProfileProject: async (args) => {
    try {
      const result = await window.api.lanyProfiles.transferProject(args)
      if (result.status === 'duplicate-target') {
        toast.error(
          translate(
            'auto.store.slices.lany.profiles.f518e89aa5',
            'Project already exists in that profile'
          )
        )
      }
      if (result.status === 'transferred' && result.appExit) {
        set({ lanyProfileSwitching: true })
      }
      return result
    } catch (err) {
      console.error('Failed to transfer Lany Agent profile project:', err)
      toast.error(
        translate('auto.store.slices.lany.profiles.f03ae7f27b', 'Failed to transfer project'),
        {
          description: readIpcErrorDetail(err) ?? String(err)
        }
      )
      return null
    }
  }
})
