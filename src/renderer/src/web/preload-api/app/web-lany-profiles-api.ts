import type { PreloadApi } from '../../../../../preload/api-types'
import {
  DEFAULT_LOCAL_LANY_PROFILE_ID,
  createDefaultLocalLanyProfile
} from '../../../../../shared/lany-profiles/lany-profiles'
import { noopUnsubscribe } from '../web-storage'

export function createWebLanyProfilesApi(): Partial<PreloadApi> {
  const webLanyProfileAuthStatus = () =>
    Promise.resolve({
      activeProfileId: DEFAULT_LOCAL_LANY_PROFILE_ID,
      configured: false,
      state: 'unconfigured' as const,
      persistence: 'none' as const,
      setupMessage: 'Lany Agent Cloud sign-in is not available in the browser fallback.'
    })
  return {
    lanyProfiles: {
      list: () =>
        Promise.resolve({
          activeProfileId: DEFAULT_LOCAL_LANY_PROFILE_ID,
          profiles: [createDefaultLocalLanyProfile(0)],
          multiProfileUi: false
        }),
      authStatus: webLanyProfileAuthStatus,
      onAuthStatusChanged: () => noopUnsubscribe,
      onSignInProgressChanged: () => noopUnsubscribe,
      createLocal: () =>
        Promise.resolve({
          activeProfileId: DEFAULT_LOCAL_LANY_PROFILE_ID,
          profiles: [createDefaultLocalLanyProfile(0)],
          profile: createDefaultLocalLanyProfile(0)
        }),
      createCloudLinked: async () => ({
        status: 'unconfigured',
        auth: await webLanyProfileAuthStatus()
      }),
      switchProfile: () => Promise.resolve({ status: 'already-active' }),
      transferProject: (args) =>
        Promise.resolve({
          status: 'duplicate-target',
          sourceProfileId: args.sourceProfileId,
          targetProfileId: args.targetProfileId,
          sourceRepoId: args.repoId,
          duplicateRepoId: args.repoId
        }),
      findProjectProfiles: async () => ({ projects: [] }),
      connectCurrent: async () => ({
        status: 'unconfigured',
        auth: await webLanyProfileAuthStatus()
      }),
      signInProgress: async () => null,
      cancelSignIn: async () => {},
      refreshAuth: async () => ({
        status: 'unconfigured',
        auth: await webLanyProfileAuthStatus()
      }),
      signOutCurrent: async () => ({
        status: 'signed-out',
        auth: await webLanyProfileAuthStatus(),
        activeProfileId: DEFAULT_LOCAL_LANY_PROFILE_ID,
        profiles: [createDefaultLocalLanyProfile(0)]
      }),
      selectOrg: async () => ({
        status: 'unconfigured',
        auth: await webLanyProfileAuthStatus()
      }),
      openCloudConsole: async () => ({ status: 'unconfigured' }),
      accountDeletionPreview: async () => ({ status: 'unconfigured' }),
      accountDeletionStart: async () => ({
        status: 'failed',
        error: '',
        errorCode: 'unconfigured'
      })
    }
  }
}
