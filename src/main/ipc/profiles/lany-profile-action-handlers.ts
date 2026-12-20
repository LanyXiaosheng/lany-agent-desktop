import { ipcMain } from 'electron'
import type { Store } from '../../persistence/loading-store/store'
import type {
  CreateLocalLanyProfileArgs,
  CreateLocalLanyProfileResult,
  CreateCloudLinkedLanyProfileArgs,
  CreateCloudLinkedLanyProfileResult,
  FindLanyProfileProjectsByPathArgs,
  FindLanyProfileProjectsByPathResult,
  LanyProfileAppExit,
  RefreshCurrentLanyProfileAuthResult,
  SwitchLanyProfileArgs,
  SwitchLanyProfileResult,
  TransferLanyProfileProjectArgs,
  TransferLanyProfileProjectResult,
  ConnectCurrentLanyProfileResult,
  SelectLanyProfileOrgArgs,
  SelectLanyProfileOrgResult,
  SignOutCurrentLanyProfileResult
} from '../../../shared/lany-profiles/lany-profiles'
import {
  createLocalLanyProfile,
  getLanyProfileListState,
  setActiveLanyProfile
} from '../../lany-profiles/profile-index-store'
import { initializeNewLanyProfileState } from '../../lany-profiles/storage/new-profile-state'
import { getProfileUserDataPath } from '../../lany-profiles/profile-storage-paths'
import { transferLanyProfileProject } from '../../lany-profiles/project-transfer/profile-project-transfer'
import { transferActiveProfileProject } from '../../lany-profiles/project-transfer/profile-active-transfer'
import { findLanyProfileProjectsByPath } from '../../lany-profiles/catalog/profile-project-presence'
import {
  flushActiveProfileBeforeFileMutation,
  flushActiveProfileBeforeRelaunch
} from '../../lany-profiles/storage/profile-persistence-deadline'
import { normalizeExecutionHostId } from '../../../shared/execution-host/execution-host'
import type { LanyAccountService } from '../../lany-profiles/lany-account-service'
import {
  isLanyCloudConsoleSection,
  type LanyCloudConsoleOpenResult
} from '../../../shared/lany-cloud-console'
import { cancelLanyCloudSignIn } from '../../lany-profiles/cloud-auth/profile-cloud-sign-in-progress'
import { isSignInRequiredByManagedPolicy } from '../../lany-profiles/managed-policy/managed-policy-state'
import { profileIdFromArgs } from './lany-profile-id-arg'
import { scheduleProfileRelaunch } from './lany-profile-relaunch'
import { transferProjectArgsFromUnknown } from './lany-profile-project-transfer-args'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'

export type RegisterLanyProfileHandlersOptions = {
  onBeforeRelaunch?: () => void | Promise<void>
  onRelaunchCommitted?: () => void
}

function findProjectsByPathArgsFromUnknown(args: unknown): FindLanyProfileProjectsByPathArgs {
  if (!args || typeof args !== 'object') {
    throw new Error('invalid_lany_profile_project_path')
  }
  const candidate = args as FindLanyProfileProjectsByPathArgs
  const path = typeof candidate.path === 'string' ? candidate.path.trim() : ''
  if (!path) {
    throw new Error('invalid_lany_profile_project_path')
  }
  let executionHostId: FindLanyProfileProjectsByPathArgs['executionHostId'] = null
  if (candidate.executionHostId !== null && candidate.executionHostId !== undefined) {
    if (typeof candidate.executionHostId !== 'string') {
      throw new Error('invalid_lany_profile_project_path')
    }
    executionHostId = normalizeExecutionHostId(candidate.executionHostId)
    if (!executionHostId) {
      throw new Error('invalid_lany_profile_project_path')
    }
  }
  return {
    path,
    connectionId:
      typeof candidate.connectionId === 'string' ? candidate.connectionId.trim() || null : null,
    executionHostId,
    excludeProfileId:
      typeof candidate.excludeProfileId === 'string'
        ? candidate.excludeProfileId.trim() || null
        : null
  }
}

function orgIdFromUnknown(args: unknown): string {
  if (!args || typeof args !== 'object') {
    throw new Error('invalid_lany_profile_org_selection')
  }
  const orgId = (args as SelectLanyProfileOrgArgs).orgId?.trim()
  if (!orgId) {
    throw new Error('invalid_lany_profile_org_selection')
  }
  return orgId
}

function createCloudLinkedProfileArgsFromUnknown(args: unknown): CreateCloudLinkedLanyProfileArgs {
  if (!args || typeof args !== 'object') {
    return {}
  }
  const candidate = args as CreateCloudLinkedLanyProfileArgs
  const orgId = typeof candidate.orgId === 'string' ? candidate.orgId.trim() : undefined
  const name = typeof candidate.name === 'string' ? candidate.name.trim() : undefined
  return {
    ...(orgId ? { orgId } : {}),
    ...(name ? { name } : {})
  }
}

async function runBeforeProfileRelaunch(
  options: RegisterLanyProfileHandlersOptions
): Promise<void> {
  try {
    // The active profile or its writer already changed before this hook.
    options.onRelaunchCommitted?.()
    await options.onBeforeRelaunch?.()
  } catch (error) {
    console.warn(
      '[lany-profiles] Pre-relaunch cleanup failed; continuing profile switch:',
      error instanceof Error ? error.name : typeof error
    )
  }
}

export function registerLanyProfileActionHandlers(
  store: Store,
  lanyAccount: LanyAccountService,
  options: RegisterLanyProfileHandlersOptions = {},
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle(
    'lanyProfiles:createLocal',
    (_event, args?: CreateLocalLanyProfileArgs): CreateLocalLanyProfileResult => {
      if (isSignInRequiredByManagedPolicy()) {
        throw new Error('local_profile_disabled_by_managed_policy')
      }
      const result = createLocalLanyProfile(args)
      initializeNewLanyProfileState(
        result.profile.id,
        store.getSettings().telemetry,
        undefined,
        store.getSettings()
      )
      return result
    }
  )

  ipc.handle(
    'lanyProfiles:switch',
    async (event, args: SwitchLanyProfileArgs): Promise<SwitchLanyProfileResult> => {
      const profileId = profileIdFromArgs(args)
      const current = getLanyProfileListState()
      if (profileId === current.activeProfileId) {
        return { status: 'already-active' }
      }
      if (isSignInRequiredByManagedPolicy()) {
        const target = current.profiles.find((profile) => profile.id === profileId)
        if (!target || target.kind === 'local' || !target.cloud) {
          throw new Error('local_profile_disabled_by_managed_policy')
        }
      }

      // Flush the source profile before switching the startup index; keep its writer alive through relaunch cleanup.
      await flushActiveProfileBeforeRelaunch(store)
      setActiveLanyProfile(profileId)
      await runBeforeProfileRelaunch(options)

      return {
        status: scheduleProfileRelaunch('profile-switch', event.sender, 'profile-switched')
      }
    }
  )

  ipc.handle(
    'lanyProfiles:transferProject',
    async (
      event,
      rawArgs: TransferLanyProfileProjectArgs
    ): Promise<TransferLanyProfileProjectResult> => {
      const args = transferProjectArgsFromUnknown(rawArgs)
      const current = getLanyProfileListState()
      if (args.targetProfileId === current.activeProfileId) {
        throw new Error('active_target_lany_profile_transfer_requires_relaunch')
      }
      if (args.mode === 'move' && args.sourceProfileId === current.activeProfileId) {
        // Finish transfer before relaunch side effects so validation failure cannot strand the app quitting.
        const result = await transferActiveProfileProject(
          args,
          getProfileUserDataPath(),
          store,
          async () => {
            await runBeforeProfileRelaunch(options)
            scheduleProfileRelaunch('profile-transfer', event.sender)
          }
        )
        if (result.status === 'transferred') {
          await runBeforeProfileRelaunch(options)
          let appExit: LanyProfileAppExit
          try {
            setActiveLanyProfile(args.targetProfileId)
          } finally {
            // The source has already changed and its writer cannot resume.
            appExit = scheduleProfileRelaunch('profile-transfer', event.sender, 'project-moved')
          }
          return { ...result, appExit }
        }
        return result
      }
      if (args.sourceProfileId !== current.activeProfileId) {
        await store.flushPendingOrThrowAsync({ drainToStableGeneration: false })
        return transferLanyProfileProject(args, getProfileUserDataPath())
      }
      const maintenance = await flushActiveProfileBeforeFileMutation(store)
      try {
        return transferLanyProfileProject(args, getProfileUserDataPath())
      } finally {
        await maintenance.resume()
      }
    }
  )

  ipc.handle(
    'lanyProfiles:findProjectProfiles',
    (_event, rawArgs: FindLanyProfileProjectsByPathArgs): FindLanyProfileProjectsByPathResult =>
      findLanyProfileProjectsByPath(
        findProjectsByPathArgsFromUnknown(rawArgs),
        getProfileUserDataPath()
      )
  )

  ipc.handle('lanyProfiles:connectCurrent', (): Promise<ConnectCurrentLanyProfileResult> =>
    lanyAccount.connect()
  )

  ipc.handle('lanyProfiles:cancelSignIn', (): void => cancelLanyCloudSignIn())

  ipc.handle(
    'lanyProfiles:createCloudLinked',
    async (
      _event,
      rawArgs?: CreateCloudLinkedLanyProfileArgs
    ): Promise<CreateCloudLinkedLanyProfileResult> =>
      lanyAccount.createCloudLinked(createCloudLinkedProfileArgsFromUnknown(rawArgs), (profileId) =>
        initializeNewLanyProfileState(
          profileId,
          store.getSettings().telemetry,
          undefined,
          store.getSettings()
        )
      )
  )

  ipc.handle('lanyProfiles:refreshAuth', (): Promise<RefreshCurrentLanyProfileAuthResult> =>
    lanyAccount.refreshAuth()
  )

  ipc.handle('lanyProfiles:signOutCurrent', (): Promise<SignOutCurrentLanyProfileResult> =>
    lanyAccount.signOut()
  )

  ipc.handle(
    'lanyProfiles:selectOrg',
    async (_event, rawArgs: SelectLanyProfileOrgArgs): Promise<SelectLanyProfileOrgResult> =>
      lanyAccount.selectOrg(orgIdFromUnknown(rawArgs))
  )

  ipc.handle(
    'lanyProfiles:openCloudConsole',
    async (_event, rawArgs: unknown): Promise<LanyCloudConsoleOpenResult> => {
      const section =
        typeof rawArgs === 'object' && rawArgs !== null && 'section' in rawArgs
          ? rawArgs.section
          : undefined
      if (!isLanyCloudConsoleSection(section)) {
        return { status: 'failed', error: 'invalid_lany_cloud_console_section' }
      }
      return lanyAccount.openConsole(section)
    }
  )
}
