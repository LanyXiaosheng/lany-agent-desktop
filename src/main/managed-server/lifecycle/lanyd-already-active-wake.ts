import { LanydCrashLoopError, wakeManagedLanydUnlessCrashLooping } from './lanyd-managed-crash-loop'
import { wakeStoppedManagedLanyd } from './lanyd-managed-wake'
import type { LanydSlotOptions } from '../activation/lanyd-recovery-slot'
import { refreshManagedLanydSshAuthSock } from '../install/lanyd-ssh-auth-sock'

/** Already-active deploys launch nothing; wake that slot only on proven exit, including after reboot. Return whether it was started. */
export async function wakeAlreadyActiveLanyd(
  options: LanydSlotOptions,
  /** SSH-managed hosts share the crash-loop brake with every other automatic wake. */
  managed?: { environmentId: string; hostLabel: string }
): Promise<boolean> {
  const wake = managed
    ? await wakeManagedLanydUnlessCrashLooping(managed.environmentId, managed.hostLabel, options)
    : await wakeStoppedManagedLanyd(options)
  if (wake.outcome === 'crash-loop') {
    throw new LanydCrashLoopError(wake.detail)
  }
  if (wake.outcome === 'recovery-refused') {
    throw new Error(wake.reason)
  }
  if (wake.outcome === 'serving') {
    await refreshManagedLanydSshAuthSock({
      connection: options.conn,
      host: options.host,
      userDataDir: options.userDataDir,
      signal: options.signal
    })
  }
  return wake.outcome === 'started'
}
