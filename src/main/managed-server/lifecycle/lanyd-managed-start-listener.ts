import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import type { LanydManagedServing } from './lanyd-managed-serving'

// Kept apart from lanyd-managed-serving so boot can install it without loading the managed stack.
export type ManagedLanydStartListener = {
  starting: (target: SshTarget) => void
  /** Unverifiable results include the reason and log tail. */
  settled: (target: SshTarget, environmentId: string, serving: LanydManagedServing) => void
}

let startListener: ManagedLanydStartListener | null = null

export function setManagedLanydStartListener(listener: ManagedLanydStartListener | null): void {
  startListener = listener
}

export function getManagedLanydStartListener(): ManagedLanydStartListener | null {
  return startListener
}
