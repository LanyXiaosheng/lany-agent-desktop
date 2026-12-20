import { compareAppVersions, isValidAppVersion } from '../app-lifecycle/identity/app-version'
import type { LanyCloudCapabilities } from './lany-cloud-capabilities'
import type { LanyProfileAuthStatus } from './lany-profiles'

import type { LanyCloudTeamPolicy } from './lany-cloud-team-policy-schema'

export type { RequiredPluginRule, LanyCloudTeamPolicy } from './lany-cloud-team-policy-schema'

export const LANY_CLOUD_TEAM_SETTINGS = 'team_settings'
export const LANY_CLOUD_DESKTOP_REPORTING = 'desktop.deviceReporting'

export const LANY_CLOUD_TEAM_POLICY_FLAGS = {
  mobileRelay: 'relay.use',
  bots: 'desktop.bots',
  computerUse: 'desktop.computerUse',
  browserUse: 'desktop.browserUse',
  keepAwake: 'desktop.keepAwake',
  artifactSharing: 'artifacts.share',
  plugins: 'desktop.plugins',
  officialPlugins: 'plugins.official',
  communityPlugins: 'plugins.community',
  allowMemberSources: 'plugins.memberSources'
} as const

export type LanyCloudTeamFeatureFlag =
  (typeof LANY_CLOUD_TEAM_POLICY_FLAGS)[keyof typeof LANY_CLOUD_TEAM_POLICY_FLAGS]

export function getGoverningTeamCapabilities(
  capabilities: LanyCloudCapabilities | undefined
): LanyCloudCapabilities | undefined {
  return capabilities?.flags?.[LANY_CLOUD_TEAM_SETTINGS] === true &&
    capabilities.teamPolicy?.orgIds?.length
    ? capabilities
    : undefined
}

export function getDesktopReportingOrgIds(
  capabilities: LanyCloudCapabilities | undefined
): string[] {
  if (capabilities?.flags[LANY_CLOUD_DESKTOP_REPORTING] !== true) {
    return []
  }
  const policy = getGoverningTeamCapabilities(capabilities)?.teamPolicy
  return policy?.reportingOrgIds?.filter((id) => policy.orgIds.includes(id)) ?? []
}

export function isLanyCloudTeamFeatureBlocked(
  auth: LanyProfileAuthStatus | null,
  flag: LanyCloudTeamFeatureFlag
): boolean {
  return getLanyCloudTeamCapabilities(auth)?.flags[flag] === false
}

export function getLanyCloudTeamCapabilities(
  auth: LanyProfileAuthStatus | null
): LanyCloudCapabilities | undefined {
  return auth?.state === 'connected' && auth.cloud
    ? getGoverningTeamCapabilities(auth.capabilities)
    : undefined
}

/**
 * Whether the client is below the team policy's minimumVersion and must take the
 * required update even when local automatic updates are Off or disableUpdates is set.
 */
export function teamRequiresMinimumUpdateFor(
  policy: Pick<LanyCloudTeamPolicy, 'minimumVersion'> | undefined,
  currentVersion: string | null
): boolean {
  return (
    policy?.minimumVersion !== undefined &&
    currentVersion !== null &&
    isValidAppVersion(currentVersion) &&
    compareAppVersions(currentVersion, policy.minimumVersion) < 0
  )
}

/**
 * Whether the team's disableUpdates veto applies to this client. Mirrors the main
 * process's isTeamUpdatesDisabled: a client below the policy's minimumVersion must
 * still be able to check for and take the required update.
 */
export function teamDisablesUpdatesFor(
  policy: Pick<LanyCloudTeamPolicy, 'disableUpdates' | 'minimumVersion'> | undefined,
  currentVersion: string | null
): boolean {
  if (policy?.disableUpdates !== true) {
    return false
  }
  return !teamRequiresMinimumUpdateFor(policy, currentVersion)
}

export function managesUpdates(
  policy:
    | Pick<
        LanyCloudTeamPolicy,
        'updateChannel' | 'updateDelayDays' | 'minimumVersion' | 'disableUpdates' | 'forceUpdates'
      >
    | undefined
): boolean {
  return (
    policy?.updateChannel !== undefined ||
    policy?.updateDelayDays !== undefined ||
    policy?.minimumVersion !== undefined ||
    policy?.disableUpdates === true ||
    policy?.forceUpdates === true
  )
}
