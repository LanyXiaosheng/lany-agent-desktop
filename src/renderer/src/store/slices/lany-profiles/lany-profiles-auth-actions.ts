import type { StateCreator } from 'zustand'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { hostCopyCodeText } from '@/lib/host-copy/host-copy-text'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import type {
  ConnectCurrentLanyProfileResult,
  CreateCloudLinkedLanyProfileResult,
  RefreshCurrentLanyProfileAuthResult,
  SelectLanyProfileOrgResult,
  SignOutCurrentLanyProfileResult
} from '../../../../../shared/lany-profiles/lany-profiles'
import type { AppState } from '../../types'
import { SIGN_IN_FAILED_TOAST_ID } from './lany-sign-in-failed-toast-id'

function showSignInFailedToast(description: string): void {
  toast.error(
    translate('auto.store.slices.lany.profiles.33290e88ed', 'Failed to connect profile'),
    {
      id: SIGN_IN_FAILED_TOAST_ID,
      // Why: it lands while the person is still in the browser, so it waits for them.
      duration: Infinity,
      description
    }
  )
}

export type LanyProfilesAuthActions = {
  createCloudLinkedLanyProfile: (args: {
    orgId?: string
    name?: string
  }) => Promise<CreateCloudLinkedLanyProfileResult | null>
  connectCurrentLanyProfile: () => Promise<ConnectCurrentLanyProfileResult | null>
  refreshCurrentLanyProfileAuth: () => Promise<RefreshCurrentLanyProfileAuthResult | null>
  signOutCurrentLanyProfile: (options?: {
    suppressSuccessToast?: boolean
  }) => Promise<SignOutCurrentLanyProfileResult | null>
  selectLanyProfileOrg: (orgId: string) => Promise<SelectLanyProfileOrgResult | null>
}

export const createLanyProfilesAuthActions: StateCreator<
  AppState,
  [],
  [],
  LanyProfilesAuthActions
> = (set, get) => {
  let nextConnectAttempt = 0
  let appliedConnectAttempt = 0

  return {
    createCloudLinkedLanyProfile: async (args) => {
      try {
        const result = await window.api.lanyProfiles.createCloudLinked(args)
        set({
          lanyProfileAuthStatus: result.auth,
          ...(result.status === 'created'
            ? {
                activeLanyProfileId: result.activeProfileId,
                lanyProfiles: result.profiles
              }
            : {})
        })
        if (result.status === 'created') {
          toast.success(
            translate('auto.store.slices.lany.profiles.319d7cf39b', 'Cloud profile created')
          )
        } else if (result.status === 'reconnect-required') {
          toast.error(
            translate('auto.store.slices.lany.profiles.d6e764e7db', 'Reconnect this profile')
          )
        } else if (result.status === 'failed') {
          toast.error(
            translate(
              'auto.store.slices.lany.profiles.f0c9e11a6d',
              'Failed to create cloud profile'
            ),
            { description: result.error }
          )
        }
        return result
      } catch (err) {
        console.error('Failed to create Lany Agent cloud profile:', err)
        toast.error(
          translate('auto.store.slices.lany.profiles.f0c9e11a6d', 'Failed to create cloud profile'),
          {
            description: readIpcErrorDetail(err) ?? String(err)
          }
        )
        return null
      }
    },

    connectCurrentLanyProfile: async () => {
      const attempt = ++nextConnectAttempt
      try {
        // Pending PKCE must not block retry; newer linked waits supersede older callbacks.
        const result = await window.api.lanyProfiles.connectCurrent()
        if (attempt < appliedConnectAttempt) {
          return result
        }
        // Why: a new failure updates the toast in place; dismissing first can swallow it mid-exit.
        // A superseded attempt's late result must not clear a newer attempt's failure.
        if (attempt === nextConnectAttempt && result.status !== 'failed') {
          toast.dismiss(SIGN_IN_FAILED_TOAST_ID)
        }
        const alreadyConnected = get().lanyProfileAuthStatus?.state === 'connected'
        set({
          lanyProfileAuthStatus: result.auth,
          ...(result.status === 'connected'
            ? {
                activeLanyProfileId: result.activeProfileId,
                lanyProfiles: result.profiles
              }
            : {})
        })
        if (result.status === 'connected') {
          appliedConnectAttempt = attempt
          if (!alreadyConnected) {
            toast.success(
              translate('auto.store.slices.lany.profiles.9fcb07a796', 'Profile connected')
            )
          }
        } else if (result.status === 'unconfigured') {
          toast.error(
            translate(
              'auto.store.slices.lany.profiles.8b8fa73174',
              'Lany Agent Cloud sign-in is not configured'
            ),
            {
              description: result.auth.setupMessage
            }
          )
        } else if (result.status === 'timed-out' && !alreadyConnected) {
          toast.error(
            translate('auto.store.slices.lany.profiles.signInTimedOut', 'Sign-in timed out')
          )
        } else if (
          result.status === 'failed' &&
          !alreadyConnected &&
          result.auth.state !== 'connected'
        ) {
          showSignInFailedToast(
            hostCopyCodeText(result.errorCode, translate, result.errorParams) ?? result.error
          )
        }
        return result
      } catch (err) {
        console.error('Failed to connect Lany Agent profile:', err)
        if (
          attempt >= appliedConnectAttempt &&
          get().lanyProfileAuthStatus?.state !== 'connected'
        ) {
          showSignInFailedToast(readIpcErrorDetail(err) ?? String(err))
        }
        return null
      }
    },

    refreshCurrentLanyProfileAuth: async () => {
      try {
        const result = await window.api.lanyProfiles.refreshAuth()
        set({
          lanyProfileAuthStatus: result.auth,
          ...(result.status === 'refreshed'
            ? {
                activeLanyProfileId: result.activeProfileId,
                lanyProfiles: result.profiles
              }
            : {})
        })
        if (result.status === 'reconnect-required') {
          toast.error(
            translate('auto.store.slices.lany.profiles.d6e764e7db', 'Reconnect this profile')
          )
        } else if (result.status === 'failed') {
          toast.error(
            translate(
              'auto.store.slices.lany.profiles.2f6c78a039',
              'Failed to refresh profile auth'
            ),
            { description: result.error }
          )
        }
        return result
      } catch (err) {
        console.error('Failed to refresh Lany Agent profile auth:', err)
        toast.error(
          translate('auto.store.slices.lany.profiles.2f6c78a039', 'Failed to refresh profile auth'),
          {
            description: readIpcErrorDetail(err) ?? String(err)
          }
        )
        return null
      }
    },

    signOutCurrentLanyProfile: async (options) => {
      nextConnectAttempt += 1
      appliedConnectAttempt = nextConnectAttempt
      toast.dismiss(SIGN_IN_FAILED_TOAST_ID)
      try {
        const result = await window.api.lanyProfiles.signOutCurrent()
        set({
          activeLanyProfileId: result.activeProfileId,
          lanyProfiles: result.profiles,
          lanyProfileAuthStatus: result.auth
        })
        if (!options?.suppressSuccessToast && result.auth.state !== 'connected') {
          toast.success(
            translate('auto.store.slices.lany.profiles.a37b5e6d37', 'Signed out of Lany Agent')
          )
        }
        return result
      } catch (err) {
        console.error('Failed to sign out of Lany Agent profile:', err)
        toast.error(translate('auto.store.slices.lany.profiles.83600521e7', 'Failed to sign out'), {
          description: readIpcErrorDetail(err) ?? String(err)
        })
        return null
      }
    },

    selectLanyProfileOrg: async (orgId) => {
      try {
        const result = await window.api.lanyProfiles.selectOrg({ orgId })
        set({
          lanyProfileAuthStatus: result.auth,
          ...(result.status === 'selected'
            ? {
                activeLanyProfileId: result.activeProfileId,
                lanyProfiles: result.profiles
              }
            : {})
        })
        if (result.status === 'reconnect-required') {
          toast.error(
            translate('auto.store.slices.lany.profiles.d6e764e7db', 'Reconnect this profile')
          )
        } else if (result.status === 'failed') {
          toast.error(
            translate(
              'auto.store.slices.lany.profiles.76deec8f58',
              'Failed to switch organization'
            ),
            { description: result.error }
          )
        }
        return result
      } catch (err) {
        console.error('Failed to switch Lany Agent profile org:', err)
        toast.error(
          translate('auto.store.slices.lany.profiles.76deec8f58', 'Failed to switch organization'),
          {
            description: readIpcErrorDetail(err) ?? String(err)
          }
        )
        return null
      }
    }
  }
}
