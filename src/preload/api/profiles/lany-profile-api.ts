import type {
  AccountDeletionPreviewResult,
  AccountDeletionStartArgs,
  AccountDeletionStartResult
} from '../../../shared/lany-profiles/account-deletion'
import type {
  LanyCloudSignInProgress,
  ConnectCurrentLanyProfileResult,
  CreateCloudLinkedLanyProfileArgs,
  CreateCloudLinkedLanyProfileResult,
  CreateLocalLanyProfileArgs,
  CreateLocalLanyProfileResult,
  FindLanyProfileProjectsByPathArgs,
  FindLanyProfileProjectsByPathResult,
  LanyProfileAuthStatus,
  LanyProfileListResult,
  RefreshCurrentLanyProfileAuthResult,
  SelectLanyProfileOrgArgs,
  SelectLanyProfileOrgResult,
  SignOutCurrentLanyProfileResult,
  SwitchLanyProfileArgs,
  SwitchLanyProfileResult,
  TransferLanyProfileProjectArgs,
  TransferLanyProfileProjectResult
} from '../../../shared/lany-profiles/lany-profiles'
import type {
  LanyCloudConsoleOpenArgs,
  LanyCloudConsoleOpenResult
} from '../../../shared/lany-cloud-console'

export type LanyProfileApi = {
  /** True when main detected an OS managed policy at birth, before async authStatus resolves. */
  initialManagedDevice?: boolean
  list: () => Promise<LanyProfileListResult>
  authStatus: () => Promise<LanyProfileAuthStatus>
  /** Fires when main changed the stored auth status on its own (e.g. a revoked session). */
  onAuthStatusChanged: (callback: () => void) => () => void
  createLocal: (args?: CreateLocalLanyProfileArgs) => Promise<CreateLocalLanyProfileResult>
  createCloudLinked: (
    args?: CreateCloudLinkedLanyProfileArgs
  ) => Promise<CreateCloudLinkedLanyProfileResult>
  switchProfile: (args: SwitchLanyProfileArgs) => Promise<SwitchLanyProfileResult>
  transferProject: (
    args: TransferLanyProfileProjectArgs
  ) => Promise<TransferLanyProfileProjectResult>
  findProjectProfiles: (
    args: FindLanyProfileProjectsByPathArgs
  ) => Promise<FindLanyProfileProjectsByPathResult>
  connectCurrent: () => Promise<ConnectCurrentLanyProfileResult>
  signInProgress: () => Promise<LanyCloudSignInProgress | null>
  onSignInProgressChanged: (
    callback: (progress: LanyCloudSignInProgress | null) => void
  ) => () => void
  cancelSignIn: () => Promise<void>
  refreshAuth: () => Promise<RefreshCurrentLanyProfileAuthResult>
  signOutCurrent: () => Promise<SignOutCurrentLanyProfileResult>
  selectOrg: (args: SelectLanyProfileOrgArgs) => Promise<SelectLanyProfileOrgResult>
  /** Opens a web console page in the system browser, signed in when auth issues a ticket. */
  openCloudConsole: (args: LanyCloudConsoleOpenArgs) => Promise<LanyCloudConsoleOpenResult>
  accountDeletionPreview: () => Promise<AccountDeletionPreviewResult>
  accountDeletionStart: (args: AccountDeletionStartArgs) => Promise<AccountDeletionStartResult>
}
