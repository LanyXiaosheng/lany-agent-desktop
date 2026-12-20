import { stripCredentialsFromMessage } from '../../git/remotes/git-remote-error'
import type { LanyVmRecipe } from '../../workspace-setup/lany-yaml-hook-types'

export function getProvisionedRootRecipeRepoUrl(
  checkoutMode: LanyVmRecipe['checkoutMode'],
  remoteUrl: string | undefined
): string | undefined {
  if (checkoutMode !== 'provisioned-root' || !remoteUrl) {
    return undefined
  }
  return stripCredentialsFromMessage(remoteUrl)
}
