import type {
  ConnectCurrentLanyProfileResult,
  CreateCloudLinkedLanyProfileArgs,
  CreateCloudLinkedLanyProfileResult,
  LanyProfileAuthStatus,
  SelectLanyProfileOrgResult,
  SignOutCurrentLanyProfileResult
} from '../../../shared/lany-profiles/lany-profiles'
import { ensureActiveLanyProfile } from '../profile-index-store'
import { getLanyCloudAuthConfig, isLanyCloudDevAuthEnabled } from './profile-cloud-auth-config'
import {
  invalidateCloudSessionChanges,
  readCloudSession,
  signInCloudSession,
  signOutCloudSession
} from '../cloud-session/profile-cloud-session-owner'
import {
  createLanyCloudProfile,
  exchangeLanyCloudAuthCode,
  revokeLanyCloudSession
} from './profile-cloud-client'
import { cloudSignInFailure } from './profile-cloud-request-error'
import { beginLanyCloudPkceFlow, type LanyCloudBrowserReturn } from './profile-cloud-pkce'
import { lanyCloudCallbackOutcomeOf } from './profile-cloud-callback-page'
import {
  createCloudLinkedLanyProfileRecord,
  unlinkLanyProfileFromCloud
} from './profile-cloud-index'
import { runWithFreshLanyCloudSession } from '../cloud-session/profile-cloud-session-refresh'
import {
  connectDevLanyCloudProfile,
  createDevCloudLinkedLanyProfile,
  selectDevLanyCloudOrg
} from './profile-cloud-dev-service'
import { getLanyProfileAuthStatusFromProfile } from './profile-cloud-auth-status'
import { selectCloudOrg } from '../cloud-org/profile-cloud-org-selection'
import {
  endLanyCloudSignInProgress,
  setLanyCloudSignInLink,
  startLanyCloudSignInProgress
} from './profile-cloud-sign-in-progress'
import { clearRelayRegionPreferenceCache } from '../../runtime/mobile-cloud-relay/region-selection/relay-region-preference'

import './profile-cloud-capability-refresh'
import {
  commitExchangedCloudSession,
  type CloudSessionCommitGuards
} from '../cloud-session/profile-cloud-session-commit'
import * as connectAttempts from './profile-cloud-connect-attempts'
import { loadOrCreateHostInstallationId } from '../../runtime/hosts/platform-probe/host-descriptor'

function invalidateOutstandingCloudConnectAttempts(): number {
  const epoch = connectAttempts.supersedeCloudConnectAttempts()
  endLanyCloudSignInProgress()
  return epoch
}

export function getCurrentLanyProfileAuthStatus(userDataPath: string): LanyProfileAuthStatus {
  return getLanyProfileAuthStatusFromProfile(ensureActiveLanyProfile(userDataPath), userDataPath)
}

export async function connectCurrentLanyProfile(
  userDataPath: string,
  openBrowser: (url: string) => Promise<void>,
  mayCommit?: CloudSessionCommitGuards['mayCommit']
): Promise<ConnectCurrentLanyProfileResult> {
  const active = ensureActiveLanyProfile(userDataPath)
  if (isLanyCloudDevAuthEnabled()) {
    const list = connectDevLanyCloudProfile(active, userDataPath)
    return {
      status: 'connected',
      auth: getCurrentLanyProfileAuthStatus(userDataPath),
      activeProfileId: list.activeProfileId,
      profiles: list.profiles
    }
  }

  const configState = getLanyCloudAuthConfig()
  if (!configState.configured) {
    return {
      status: 'unconfigured',
      auth: getLanyProfileAuthStatusFromProfile(active, userDataPath)
    }
  }

  const attempt = connectAttempts.beginCloudConnectAttempt()
  const browserWait = new AbortController()
  startLanyCloudSignInProgress(attempt, () => browserWait.abort())
  let respondToBrowser: LanyCloudBrowserReturn['respond'] | undefined
  const finish = (result: ConnectCurrentLanyProfileResult): ConnectCurrentLanyProfileResult => {
    respondToBrowser?.(lanyCloudCallbackOutcomeOf(result))
    return result
  }
  try {
    const code = await beginLanyCloudPkceFlow(configState.config, active.profile.id, {
      openBrowser,
      signal: browserWait.signal,
      onAuthorizeUrl: (link) => setLanyCloudSignInLink(attempt, link)
    })
    respondToBrowser = code.respond
    // The browser came back, so its link is spent.
    setLanyCloudSignInLink(attempt, null)
    if (connectAttempts.isCloudConnectAttemptSuperseded(attempt)) {
      return finish({ status: 'cancelled', auth: getCurrentLanyProfileAuthStatus(userDataPath) })
    }
    const exchange = await exchangeLanyCloudAuthCode(configState.config, {
      ...code,
      localProfileId: active.profile.id,
      // Created if missing: a first sign-in may come before anything else wrote it.
      machineId: await loadOrCreateHostInstallationId(userDataPath).catch(() => null)
    })
    const outcome = await commitExchangedCloudSession({
      config: configState.config,
      profileId: active.profile.id,
      userDataPath,
      attempt,
      exchange,
      guards: { mayCommit }
    })
    if (outcome.status === 'cancelled') {
      return finish({ status: 'cancelled', auth: getCurrentLanyProfileAuthStatus(userDataPath) })
    }
    if (outcome.status === 'refused') {
      // The refusal's English, and its code when it has one.
      return finish({
        ...outcome,
        status: 'failed',
        auth: getCurrentLanyProfileAuthStatus(userDataPath)
      })
    }
    return finish({
      status: 'connected',
      auth: getCurrentLanyProfileAuthStatus(userDataPath),
      activeProfileId: outcome.list.activeProfileId,
      profiles: outcome.list.profiles
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (
      message === 'lany_cloud_auth_timeout' &&
      connectAttempts.isNewestCloudConnectAttempt(attempt)
    ) {
      return finish({ status: 'timed-out', auth: getCurrentLanyProfileAuthStatus(userDataPath) })
    }
    if (
      message === 'lany_cloud_auth_timeout' ||
      message === 'lany_cloud_auth_denied' ||
      message === 'lany_cloud_auth_cancelled'
    ) {
      return finish({ status: 'cancelled', auth: getCurrentLanyProfileAuthStatus(userDataPath) })
    }
    return finish({
      status: 'failed',
      auth: getCurrentLanyProfileAuthStatus(userDataPath),
      ...cloudSignInFailure(error, message)
    })
  } finally {
    endLanyCloudSignInProgress(attempt)
  }
}

export async function signOutCurrentLanyProfile(
  userDataPath: string
): Promise<SignOutCurrentLanyProfileResult> {
  // Pending browser sign-ins must not relink after explicit sign-out.
  const signOutEpoch = invalidateOutstandingCloudConnectAttempts()
  const active = ensureActiveLanyProfile(userDataPath)
  const configState = getLanyCloudAuthConfig()
  const session = readCloudSession(active.profile.id, userDataPath)
  // Fence before network I/O so in-flight refreshes cannot save after sign-out.
  invalidateCloudSessionChanges(active.profile.id, userDataPath)
  if (!isLanyCloudDevAuthEnabled() && configState.configured && session.status === 'found') {
    await revokeLanyCloudSession(configState.config, session.session).catch(() => undefined)
  }
  if (connectAttempts.cloudConnectLinkEpoch() > signOutEpoch) {
    const current = ensureActiveLanyProfile(userDataPath)
    return {
      status: 'signed-out',
      auth: getCurrentLanyProfileAuthStatus(userDataPath),
      activeProfileId: current.index.activeProfileId,
      profiles: current.index.profiles
    }
  }
  signOutCloudSession(active.profile.id, userDataPath)
  const list = unlinkLanyProfileFromCloud(active.profile.id, userDataPath)
  try {
    clearRelayRegionPreferenceCache(userDataPath)
  } catch {
    // A leftover latency cache must not fail the sign-out itself.
  }
  return {
    status: 'signed-out',
    auth: getCurrentLanyProfileAuthStatus(userDataPath),
    activeProfileId: list.activeProfileId,
    profiles: list.profiles
  }
}

export async function createCloudLinkedLanyProfile(
  userDataPath: string,
  args: CreateCloudLinkedLanyProfileArgs
): Promise<CreateCloudLinkedLanyProfileResult> {
  const active = ensureActiveLanyProfile(userDataPath)
  const currentAuth = () => getCurrentLanyProfileAuthStatus(userDataPath)
  if (isLanyCloudDevAuthEnabled()) {
    const result = createDevCloudLinkedLanyProfile(active, userDataPath, args)
    if (result.status !== 'created') {
      return {
        status: 'reconnect-required',
        auth: getLanyProfileAuthStatusFromProfile(active, userDataPath)
      }
    }
    return {
      status: 'created',
      auth: currentAuth(),
      activeProfileId: result.list.activeProfileId,
      profiles: result.list.profiles,
      profile: result.list.profile
    }
  }

  const configState = getLanyCloudAuthConfig()
  if (!configState.configured) {
    return {
      status: 'unconfigured',
      auth: getLanyProfileAuthStatusFromProfile(active, userDataPath)
    }
  }
  try {
    const operation = await runWithFreshLanyCloudSession(
      configState.config,
      active,
      userDataPath,
      (session) => createLanyCloudProfile(configState.config, session, args)
    )
    if (operation.status !== 'ok') {
      return { status: 'reconnect-required', auth: currentAuth() }
    }
    const created = operation.value
    const list = createCloudLinkedLanyProfileRecord(
      created.cloud,
      { name: args.name, capabilities: created.capabilities },
      userDataPath
    )
    signInCloudSession(list.profile.id, userDataPath, created)
    return {
      status: 'created',
      auth: currentAuth(),
      activeProfileId: list.activeProfileId,
      profiles: list.profiles,
      profile: list.profile
    }
  } catch (error) {
    return {
      status: 'failed',
      auth: currentAuth(),
      error: error instanceof Error ? error.message : String(error)
    }
  }
}

export async function selectCurrentLanyProfileOrg(
  userDataPath: string,
  orgId: string
): Promise<SelectLanyProfileOrgResult> {
  const active = ensureActiveLanyProfile(userDataPath)
  const currentAuth = () => getCurrentLanyProfileAuthStatus(userDataPath)
  if (isLanyCloudDevAuthEnabled()) {
    const result = selectDevLanyCloudOrg(active, userDataPath, orgId)
    if (result.status !== 'updated') {
      return {
        status: 'reconnect-required',
        auth: getLanyProfileAuthStatusFromProfile(active, userDataPath)
      }
    }
    return {
      status: 'selected',
      auth: currentAuth(),
      activeProfileId: result.list.activeProfileId,
      profiles: result.list.profiles
    }
  }

  const configState = getLanyCloudAuthConfig()
  if (!configState.configured) {
    return {
      status: 'unconfigured',
      auth: getLanyProfileAuthStatusFromProfile(active, userDataPath)
    }
  }
  try {
    const list = await selectCloudOrg({
      config: configState.config,
      active,
      userDataPath,
      orgId
    })
    if (!list) {
      return { status: 'reconnect-required', auth: currentAuth() }
    }
    return {
      status: 'selected',
      auth: currentAuth(),
      activeProfileId: list.activeProfileId,
      profiles: list.profiles
    }
  } catch (error) {
    return {
      status: 'failed',
      auth: currentAuth(),
      error: error instanceof Error ? error.message : String(error)
    }
  }
}
