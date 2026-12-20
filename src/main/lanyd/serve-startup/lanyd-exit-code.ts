import { LanydBindAddressError } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-bind-address'
import { LanydBundledRuntimeError } from '../runtime-launch/lanyd-bundled-runtime'
import { LanydInstanceLockError } from '../instance-lock/lanyd-data-root-privacy'
import { ProfileStateAccessError } from '../../persistence/profile-state/access/profile-state-access-error'
import { LANYD_EXIT_CONFIGURATION } from './lanyd-configuration-exit'
import { SINGLE_INSTANCE_ALREADY_RUNNING_EXIT_CODE } from '../../../shared/app-lifecycle/launch/single-instance-exit-code'
import { LANYD_EXIT_TERMINALS_NOT_DURABLE } from '../../../shared/remote-runtime/serve-supervisor/serve-supervised-terminal-durability'
import { LanydTerminalsNotDurableError } from './lanyd-serve-supervision'

export const LANYD_EXIT_FAILED = 1

export function resolveLanydExitCode(error: unknown): number {
  // Supervisors wait for an existing holder instead of abandoning the host.
  if (
    error instanceof LanydInstanceLockError &&
    error.code === 'lanyd_instance_lock_holder_unverifiable'
  ) {
    return SINGLE_INSTANCE_ALREADY_RUNNING_EXIT_CODE
  }
  if (error instanceof LanydTerminalsNotDurableError) {
    return LANYD_EXIT_TERMINALS_NOT_DURABLE
  }
  return error instanceof LanydInstanceLockError ||
    error instanceof LanydBindAddressError ||
    error instanceof LanydBundledRuntimeError ||
    error instanceof ProfileStateAccessError
    ? LANYD_EXIT_CONFIGURATION
    : LANYD_EXIT_FAILED
}
