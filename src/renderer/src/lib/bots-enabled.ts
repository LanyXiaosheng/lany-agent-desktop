// Whether bots are on: the user's setting, unless their Lany Agent Cloud team blocks them. Kept apart from the bot
// catalog so workspace activation and the app rail can read it without importing the catalog (which imports them).
import type { AppState } from '@/store/types'
import {
  isLanyCloudTeamFeatureBlocked,
  LANY_CLOUD_TEAM_POLICY_FLAGS
} from '../../../shared/lany-profiles/lany-cloud-team-policy'

export function selectBotsEnabled(
  state: Pick<AppState, 'settings' | 'lanyProfileAuthStatus'>
): boolean {
  return (
    state.settings?.botsEnabled !== false &&
    !isLanyCloudTeamFeatureBlocked(state.lanyProfileAuthStatus, LANY_CLOUD_TEAM_POLICY_FLAGS.bots)
  )
}
