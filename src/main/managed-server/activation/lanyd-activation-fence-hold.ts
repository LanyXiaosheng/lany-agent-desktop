/** Retry live fences later, clear abandoned bare fences, and require recovery for interrupted journaled state. */
import {
  lanydActivationFenceExists,
  withStaleLanydActivationRecoveryLock,
  type LanydActivationLockOptions
} from './lanyd-activation-lock'
import { readLanydActivationTransaction } from './lanyd-activation-transaction-store'
import { lanydActivationFenceLockDir } from './lanyd-activation-transaction'
import { isRelayInstallLockStale } from '../install/remote-install-lock'
import { findExitedOwnLockToken } from './lanyd-exited-own-lock'
import { lanydRemoteBaseDir } from '../install/lanyd-remote-windows-node'

export const LANYD_ACTIVATION_FENCE_BUSY_CODE = 'lanyd_activation_fence_busy'
const LANYD_ACTIVATION_RECOVERY_REQUIRED_CODE = 'lanyd_activation_recovery_required'

type LanydActivationFenceRefusal = {
  code: string
  reason: string
  /** Bare stale fence cleared; the caller may retry immediately. */
  cleared?: true
}

export async function lanydActivationFenceRefusal(
  options: LanydActivationLockOptions,
  attempt: string
): Promise<LanydActivationFenceRefusal> {
  const lockDir = lanydActivationFenceLockDir(options.host, options.remoteHome)
  const journal = (await readLanydActivationTransaction(options).catch(() => null)) !== null
  const baseDir = lanydRemoteBaseDir(options.host, options.remoteHome)
  const stale =
    (await findExitedOwnLockToken(options, lockDir, { baseDir, guardsStateMutation: true })) !==
      null || (await isRelayInstallLockStale(options.conn, lockDir, options.host))
  if (stale && !journal && (await clearAbandonedFence(options))) {
    return {
      code: LANYD_ACTIVATION_FENCE_BUSY_CODE,
      reason: `An abandoned fence held this host and was cleared; the ${attempt} is retried.`,
      cleared: true
    }
  }
  const stuck = stale || (journal && !(await lanydActivationFenceExists(options).catch(() => true)))
  return stuck
    ? {
        code: LANYD_ACTIVATION_RECOVERY_REQUIRED_CODE,
        reason: `An interrupted update or stop holds this host, so the ${attempt} did not start. Recover it first.`
      }
    : {
        code: LANYD_ACTIVATION_FENCE_BUSY_CODE,
        reason: `Another run is changing this host’s Lany Agent server, so the ${attempt} did not start. It is retried on a later connect.`
      }
}

/** Drop a stale fence only after rechecking under takeover that no journal appeared. */
async function clearAbandonedFence(options: LanydActivationLockOptions): Promise<boolean> {
  try {
    return await withStaleLanydActivationRecoveryLock(options, async (lock) => {
      if (await readLanydActivationTransaction(options)) {
        lock.retain()
        return false
      }
      return true
    })
  } catch {
    // Failed takeover leaves the fence intact for normal refusal classification.
    return false
  }
}
