import { useAppStoreKey } from '@/store/use-app-store-keys'
import {
  isLanyCloudTeamFeatureBlocked,
  type LanyCloudTeamFeatureFlag
} from '../../../shared/lany-profiles/lany-cloud-team-policy'

export function useLanyTeamFeatureBlocked(flag: LanyCloudTeamFeatureFlag): boolean {
  return useAppStoreKey('lanyProfileAuthStatus', (lanyProfileAuthStatus) =>
    isLanyCloudTeamFeatureBlocked(lanyProfileAuthStatus, flag)
  )
}
