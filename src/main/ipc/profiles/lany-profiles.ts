import { ipcMain } from 'electron'
import type { Store } from '../../persistence/loading-store/store'
import type {
  LanyCloudSignInProgress,
  LanyProfileAuthStatus,
  LanyProfileListResult
} from '../../../shared/lany-profiles/lany-profiles'
import { getLanyProfileListState } from '../../lany-profiles/profile-index-store'
import { isMultiProfileUiEnabled } from '../../lany-profiles/profile-ui-scope'
import type { LanyAccountService } from '../../lany-profiles/lany-account-service'
import { onLanyCloudSessionInvalidated } from '../../lany-profiles/cloud-session/profile-cloud-session-invalidation'
import {
  broadcastLanyProfileAuthStatusChanged,
  broadcastLanyProfileSignInProgressChanged,
  broadcastTeamPolicyChanges
} from './lany-profile-auth-status-broadcast'
import {
  getLanyCloudSignInProgress,
  onLanyCloudSignInProgressChanged
} from '../../lany-profiles/cloud-auth/profile-cloud-sign-in-progress'
import { registerLazyIpcHandleGroup } from '../lazy-ipc-handle-group'
import type { RegisterLanyProfileHandlersOptions } from './lany-profile-action-handlers'

const LANY_PROFILE_ACTION_IPC_CHANNELS = [
  'lanyProfiles:createLocal',
  'lanyProfiles:switch',
  'lanyProfiles:transferProject',
  'lanyProfiles:findProjectProfiles',
  'lanyProfiles:connectCurrent',
  'lanyProfiles:cancelSignIn',
  'lanyProfiles:createCloudLinked',
  'lanyProfiles:refreshAuth',
  'lanyProfiles:signOutCurrent',
  'lanyProfiles:selectOrg',
  'lanyProfiles:openCloudConsole'
] as const

const LANY_PROFILE_ACCOUNT_DELETION_IPC_CHANNELS = [
  'lanyProfiles:accountDeletionPreview',
  'lanyProfiles:accountDeletionStart'
] as const

export function registerLanyProfileHandlers(
  store: Store,
  lanyAccount: LanyAccountService,
  options: RegisterLanyProfileHandlersOptions = {}
): void {
  ipcMain.handle('lanyProfiles:list', (): LanyProfileListResult => ({
    ...getLanyProfileListState(),
    multiProfileUi: isMultiProfileUiEnabled()
  }))

  ipcMain.handle('lanyProfiles:authStatus', (): LanyProfileAuthStatus =>
    lanyAccount.getAuthStatus()
  )

  ipcMain.handle('lanyProfiles:signInProgress', (): LanyCloudSignInProgress | null =>
    getLanyCloudSignInProgress()
  )

  // Push background invalidation; re-entering onAuthMutation would loop into the relay coordinator that just failed.
  onLanyCloudSessionInvalidated(broadcastLanyProfileAuthStatusChanged)
  broadcastTeamPolicyChanges()
  onLanyCloudSignInProgressChanged(broadcastLanyProfileSignInProgressChanged)

  registerLazyIpcHandleGroup(LANY_PROFILE_ACTION_IPC_CHANNELS, async (ipc) => {
    const { registerLanyProfileActionHandlers } = await import('./lany-profile-action-handlers')
    registerLanyProfileActionHandlers(store, lanyAccount, options, ipc)
  })

  registerLazyIpcHandleGroup(LANY_PROFILE_ACCOUNT_DELETION_IPC_CHANNELS, async (ipc) => {
    const { registerLanyProfileAccountDeletionHandlers } =
      await import('./lany-profile-account-deletion-handlers')
    registerLanyProfileAccountDeletionHandlers(lanyAccount, ipc)
  })
}
