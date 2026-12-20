import { wslDistroHolderKey } from '../discovery/wsl-distro-holder-record'
import type { WslLanydHostTarget } from './wsl-lanyd-host-target'

const WSL_LANYD_ENVIRONMENT_ID_PREFIX = 'wsl:'

/** Every registered WSL host's environment id. */
export function defaultWslLanydEnvironmentId(distro: string): string {
  return `${WSL_LANYD_ENVIRONMENT_ID_PREFIX}${wslDistroHolderKey(distro)}`
}

/** Synchronous, for callers that only hold an environment id. */
export function isWslLanydEnvironmentId(environmentId: string): boolean {
  return environmentId.startsWith(WSL_LANYD_ENVIRONMENT_ID_PREFIX)
}

/** The deploy target for a distro; an explicit environment id or label wins. */
export function wslLanydHostTarget(
  distro: string,
  options: { environmentId?: string; label?: string }
): WslLanydHostTarget {
  return {
    kind: 'wsl',
    id: options.environmentId ?? defaultWslLanydEnvironmentId(distro),
    distro,
    label: options.label ?? distro
  }
}
