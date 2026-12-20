import { ipcRenderer } from 'electron'
import { subscribeToIpc } from '../subscribe-to-ipc'
import type { PreloadApi } from '../../api-types'
import {
  LANY_PROFILE_AUTH_STATUS_CHANGED_CHANNEL,
  LANY_PROFILE_SIGN_IN_PROGRESS_CHANGED_CHANNEL
} from '../../../shared/lany-profiles/lany-profile-channels'
import type {
  LanyCloudSignInProgress,
  LanyProfileListResult,
  SwitchLanyProfileResult,
  TransferLanyProfileProjectResult
} from '../../../shared/lany-profiles/lany-profiles'
import { prepareAndInvokeAppRestart } from '../../renderer/restart/renderer-restart-wiring'
import { awaitBeforeUnloadCheckpoint } from '../../renderer/renderer-runtime'

export const lanyProfilesApi = {
  initialManagedDevice: process.argv.includes('--lany-managed-device'),
  list: () => ipcRenderer.invoke('lanyProfiles:list'),
  authStatus: () => ipcRenderer.invoke('lanyProfiles:authStatus'),
  onAuthStatusChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    return subscribeToIpc(LANY_PROFILE_AUTH_STATUS_CHANGED_CHANNEL, listener)
  },
  onSignInProgressChanged: (
    callback: (progress: LanyCloudSignInProgress | null) => void
  ): (() => void) => {
    const listener = (_event: unknown, progress: LanyCloudSignInProgress | null): void =>
      callback(progress)
    return subscribeToIpc(LANY_PROFILE_SIGN_IN_PROGRESS_CHANGED_CHANNEL, listener)
  },
  createLocal: (args) => ipcRenderer.invoke('lanyProfiles:createLocal', args),
  createCloudLinked: (args) => ipcRenderer.invoke('lanyProfiles:createCloudLinked', args),
  switchProfile: (args) =>
    prepareAndInvokeAppRestart(
      window,
      (): Promise<SwitchLanyProfileResult> => ipcRenderer.invoke('lanyProfiles:switch', args),
      awaitBeforeUnloadCheckpoint,
      (result) => result.status !== 'already-active'
    ),
  transferProject: async (args) => {
    const invoke = (): Promise<TransferLanyProfileProjectResult> =>
      ipcRenderer.invoke('lanyProfiles:transferProject', args)
    if (args.mode !== 'move') {
      return invoke()
    }
    const current: LanyProfileListResult = await ipcRenderer.invoke('lanyProfiles:list')
    if (args.sourceProfileId !== current.activeProfileId) {
      return invoke()
    }
    return prepareAndInvokeAppRestart(
      window,
      invoke,
      awaitBeforeUnloadCheckpoint,
      (result) => result.status === 'transferred' && result.appExit !== undefined
    )
  },
  findProjectProfiles: (args) => ipcRenderer.invoke('lanyProfiles:findProjectProfiles', args),
  connectCurrent: () => ipcRenderer.invoke('lanyProfiles:connectCurrent'),
  signInProgress: () => ipcRenderer.invoke('lanyProfiles:signInProgress'),
  cancelSignIn: () => ipcRenderer.invoke('lanyProfiles:cancelSignIn'),
  refreshAuth: () => ipcRenderer.invoke('lanyProfiles:refreshAuth'),
  signOutCurrent: () => ipcRenderer.invoke('lanyProfiles:signOutCurrent'),
  selectOrg: (args) => ipcRenderer.invoke('lanyProfiles:selectOrg', args),
  openCloudConsole: (args) => ipcRenderer.invoke('lanyProfiles:openCloudConsole', args),
  accountDeletionPreview: () => ipcRenderer.invoke('lanyProfiles:accountDeletionPreview'),
  accountDeletionStart: (args) => ipcRenderer.invoke('lanyProfiles:accountDeletionStart', args)
} satisfies PreloadApi['lanyProfiles']
