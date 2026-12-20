/** Desktop main publishes managed-server actions for runtime RPC; headless hosts without a registry advertise none. */
import type {
  LanydManagedPastLiveTerminals,
  LanydManagedCancelStopResult,
  LanydManagedDeployResult,
  LanydManagedForgetResult,
  LanydManagedRecoveryResult,
  LanydManagedRollbackResult,
  LanydManagedRuntimeStatus,
  LanydManagedStopResult
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'

export type ManagedServerActions = {
  /** `terminalCensus: false` reports terminals as uncounted instead of asking the server. */
  status: (
    selector: string,
    options?: { terminalCensus?: boolean }
  ) => Promise<LanydManagedRuntimeStatus>
  update: (
    selector: string,
    force: boolean,
    pastLiveTerminals?: LanydManagedPastLiveTerminals,
    /** With force, accepts that terminals lanyd runs itself end when the census cannot count them. */
    endInProcessTerminals?: boolean
  ) => Promise<LanydManagedDeployResult>
  rollback: (selector: string) => Promise<LanydManagedRollbackResult>
  /** `acceptChangedState` restores the snapshot over state a rejected build changed. */
  recover: (selector: string, acceptChangedState?: boolean) => Promise<LanydManagedRecoveryResult>
  stop: (selector: string) => Promise<LanydManagedStopResult>
  cancelStop: (selector: string) => Promise<LanydManagedCancelStopResult>
  forget: (selector: string) => Promise<LanydManagedForgetResult>
  /** Forget only while another saved entry still manages the same server. */
  forgetRedundant: (selector: string) => Promise<LanydManagedForgetResult>
}

let registered: ManagedServerActions | null = null

export function registerManagedServerActions(actions: ManagedServerActions | null): void {
  registered = actions
}

export function getManagedServerActions(): ManagedServerActions | null {
  return registered
}
