import { LANY_CLOUD_TEAM_POLICY_FLAGS } from '../../shared/lany-profiles/lany-cloud-team-policy'
import { isTeamFeatureBlocked } from '../lany-profiles/cloud-auth/active-team-capabilities'

export function isKeepAwakeBlockedByTeam(): boolean {
  return isTeamFeatureBlocked(LANY_CLOUD_TEAM_POLICY_FLAGS.keepAwake)
}
