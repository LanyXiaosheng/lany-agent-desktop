// Retain journal and fence until one serving slot is proven; release removes both, while only recovery may take retained state over.
import { randomUUID } from 'node:crypto'
import {
  execLanydRemote,
  withoutAbortSignal,
  type LanydRemoteExecTarget
} from '../install/lanyd-remote-runtime-control'
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'
import { acquireInstallLock, RemoteInstallLockBusyError } from '../install/remote-install-lock'
import {
  orphanInstallLockCommand,
  probeInstallLockExistsCommand
} from '../install/remote-install-lock-commands'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import {
  LANYD_FENCE_OWNER_FILENAME,
  posixLanydFenceOwnedTest,
  runWithLanydFence,
  type LanydFence
} from './lanyd-activation-fence-scope'
import { lanydRemoteBaseDir, lanydWindowsHomeOpCommand } from '../install/lanyd-remote-windows-node'
import { forgetHeldLanydFence, rememberHeldLanydFence } from './lanyd-held-fence-tokens'
import { exitedOwnLockProof } from './lanyd-exited-own-lock'
import { isWindowsRemoteHost } from '../../ssh/remote-host/ssh-remote-platform'
import {
  lanydActivationFenceLockDir,
  lanydActivationTransactionPath,
  lanydActivationTransactionRoot
} from './lanyd-activation-transaction'
import {
  readLanydActivationTransaction,
  writeLanydActivationTransaction
} from './lanyd-activation-transaction-store'
import {
  clearLanydActivationFailure,
  noteLanydActivationFailure
} from './lanyd-activation-failure-note'

const LANYD_ACTIVATION_MAX_READINESS_TIMEOUT_MS = 5 * 60_000

export type LanydActivationLockOptions = LanydRemoteExecTarget & { remoteHome: string }

export type LanydActivationLockControl = {
  /** Retain on throw once a journal describes possibly changed host state. */
  retainOnError(): void
  /** Retain on success too when serving-slot ownership remains unproven. */
  retain(): void
  /** Release even on later throw once the recorded slot is proven restored. */
  recovered(): void
}

/** Bound readiness below the stale-lock window so live waiters do not look abandoned. */
export function resolveLanydActivationReadinessTimeout(
  configured: number | undefined,
  fallback: number
): number {
  const timeout = configured ?? fallback
  if (
    !Number.isSafeInteger(timeout) ||
    timeout <= 0 ||
    timeout > LANYD_ACTIVATION_MAX_READINESS_TIMEOUT_MS
  ) {
    throw new Error(
      `lanyd readiness timeout must be an integer from 1 to ${LANYD_ACTIVATION_MAX_READINESS_TIMEOUT_MS}ms`
    )
  }
  return timeout
}

// Tolerate brief concurrent work without stalling the lifecycle queue for a full stale window.
const LANYD_ACTIVATION_FENCE_WAIT_MS = 5_000

/** Report held after a brief wait; token identifies this generation for subsequent recovery proof. */
export async function withLanydActivationLock<T>(
  options: LanydActivationLockOptions,
  run: (control: LanydActivationLockControl) => Promise<T>,
  held: () => T | Promise<T>,
  token: string = randomUUID()
): Promise<T> {
  const lockRoot = lanydActivationTransactionRoot(options.host, options.remoteHome)
  rememberHeldLanydFence(token)
  try {
    await acquireInstallLock(options.conn, lockRoot, options.host, {
      signal: options.signal,
      relayGcClaim: false,
      // Unresolved state ownership cannot become safe through age alone.
      allowStaleTakeover: false,
      waitTimeoutMs: LANYD_ACTIVATION_FENCE_WAIT_MS,
      owner: { fileName: LANYD_FENCE_OWNER_FILENAME, token }
    })
  } catch (error) {
    if (error instanceof RemoteInstallLockBusyError) {
      forgetHeldLanydFence(token)
      return await held()
    }
    throw error
  }
  const fence = activationFence(options, token)
  let retainOnError = false
  let retain = false
  try {
    const result = await runWithLanydFence(fence, () =>
      run({
        retainOnError: () => {
          retainOnError = true
        },
        retain: () => {
          retain = true
        },
        recovered: () => {
          retainOnError = false
        }
      })
    )
    await (retain ? orphanRetainedFence(options, fence) : releaseActivationFence(options, fence))
    // This run settled; an older failure no longer explains a busy fence.
    clearLanydActivationFailure(options)
    return result
  } catch (error) {
    // A fence this leaves behind reads as busy until it ages; recovery names this cause then.
    noteLanydActivationFailure(options, error)
    // Unconfirmed host work may still mutate state, so do not age its fence.
    if (!isUnconfirmedSshCommandTermination(error)) {
      await (
        retainOnError
          ? orphanRetainedFence(options, fence)
          : // Released: a fence still busy later is another run's, which this failure doesn't explain.
            releaseActivationFence(options, fence).then(() => clearLanydActivationFailure(options))
      ).catch((releaseError: unknown) => {
        console.warn(
          `[lanyd] Failed to release activation lock after an error: ${releaseError instanceof Error ? releaseError.message : String(releaseError)}`
        )
      })
    }
    throw error
  }
}

/** Recover stale, previous-boot or proven exited-own fences; a fresh live owner remains busy. */
export async function withStaleLanydActivationRecoveryLock<T>(
  options: LanydActivationLockOptions,
  run: (control: Pick<LanydActivationLockControl, 'retain'>) => Promise<T>
): Promise<T> {
  const lockRoot = lanydActivationTransactionRoot(options.host, options.remoteHome)
  const token = randomUUID()
  rememberHeldLanydFence(token)
  // Takeover replaces the token so the predecessor can neither act nor release.
  await acquireInstallLock(options.conn, lockRoot, options.host, {
    signal: options.signal,
    relayGcClaim: false,
    allowStaleTakeover: true,
    waitTimeoutMs: 0,
    owner: { fileName: LANYD_FENCE_OWNER_FILENAME, token },
    exitedOwner: exitedOwnLockProof(options, {
      baseDir: lanydRemoteBaseDir(options.host, options.remoteHome),
      guardsStateMutation: true
    })
  }).catch((error: unknown) => {
    if (error instanceof RemoteInstallLockBusyError) {
      forgetHeldLanydFence(token)
    }
    throw error
  })
  const fence = activationFence(options, token)
  let retain = false
  let result: T
  try {
    result = await runWithLanydFence(fence, async () => {
      await adoptInterruptedJournal(options)
      return run({ retain: () => (retain = true) })
    })
  } catch (error) {
    // Failed recovery retains ownership fencing until one serving slot is proven.
    if (!isUnconfirmedSshCommandTermination(error)) {
      await orphanRetainedFence(options, fence).catch(() => undefined)
    }
    throw error
  }
  await (retain ? orphanRetainedFence(options, fence) : releaseActivationFence(options, fence))
  return result
}

/** Adopt the journal into this generation so release recognizes it as owned. */
async function adoptInterruptedJournal(options: LanydActivationLockOptions): Promise<void> {
  const journal = await readLanydActivationTransaction(options).catch(() => null)
  if (journal) {
    await writeLanydActivationTransaction(options, journal)
  }
}

function activationFence(options: LanydActivationLockOptions, token: string): LanydFence {
  return { lockDir: lanydActivationFenceLockDir(options.host, options.remoteHome), token }
}

/** Age retained, finished work for immediate recovery; token guards prevent aging a successor's fence. */
async function orphanRetainedFence(
  options: LanydActivationLockOptions,
  fence: LanydFence
): Promise<void> {
  try {
    await runWithLanydFence(fence, () =>
      execLanydRemote(
        activationCleanupTarget(options),
        orphanInstallLockCommand(options.host, fence.lockDir)
      )
    )
    forgetHeldLanydFence(fence.token)
  } catch (error) {
    // Failed orphan marking keeps the fence held until its normal stale window expires.
    console.warn(
      `[lanyd] Could not mark a retained activation fence as ownerless: ${String(error)}`
    )
  }
}

/** Failed probes throw; unreadable must never mean unfenced. */
export async function lanydActivationFenceExists(
  options: LanydActivationLockOptions
): Promise<boolean> {
  const lockDir = lanydActivationFenceLockDir(options.host, options.remoteHome)
  const answer = (
    await execLanydRemote(options, probeInstallLockExistsCommand(options.host, lockDir))
  ).trim()
  if (answer !== 'LOCKED' && answer !== 'OPEN') {
    throw new Error('The activation fence probe returned no verifiable answer.')
  }
  return answer === 'LOCKED'
}

export function releaseLanydActivationFence(
  options: LanydActivationLockOptions,
  token: string
): Promise<void> {
  return releaseActivationFence(options, activationFence(options, token))
}

/** Remove only this generation: journal first, then rename the owned lock aside before deletion. */
async function releaseActivationFence(
  options: LanydActivationLockOptions,
  fence: LanydFence
): Promise<void> {
  const lockRoot = lanydActivationTransactionRoot(options.host, options.remoteHome)
  const journal = lanydActivationTransactionPath(options.host, options.remoteHome)
  // Cancellation must not prevent releasing a fence already proven unnecessary.
  const target = activationCleanupTarget(options)
  const command = isWindowsRemoteHost(options.host)
    ? lanydWindowsHomeOpCommand(options.host, options.remoteHome, 'fence-release', [
        fence.lockDir,
        journal,
        fence.token
      ])
    : posixReleaseFenceCommand(fence, journal, lockRoot)
  const answer = (await execLanydRemote(target, command)).trim()
  forgetHeldLanydFence(fence.token)
  if (answer.endsWith('SUPERSEDED')) {
    console.warn('[lanyd] A newer run had taken this activation fence over; it was left in place.')
  }
}

function activationCleanupTarget(options: LanydActivationLockOptions): LanydActivationLockOptions {
  return { ...withoutAbortSignal(options), conn: options.conn.cleanupTransport ?? options.conn }
}

/** Rename then check ownership, restoring foreign entries so stalled release cannot delete a successor's state. */
export function posixReleaseFenceCommand(
  fence: LanydFence,
  journal: string,
  lockRoot: string
): string {
  const lock = quotePosixShell(fence.lockDir)
  const journalPath = quotePosixShell(journal)
  const stamp = quotePosixShell(journalFenceStamp(fence.token))
  return [
    `${posixLanydFenceOwnedTest(fence)} || { echo SUPERSEDED; exit 0; };`,
    `ja=${journalPath}.release.$$;`,
    `if mv ${journalPath} "$ja" 2>/dev/null; then`,
    `grep -qF ${stamp} "$ja" || mv -n "$ja" ${journalPath} 2>/dev/null; rm -f "$ja"; fi;`,
    `la=${lock}.released.$$;`,
    `if mv ${lock} "$la" 2>/dev/null; then`,
    `if [ "$(cat "$la"/${LANYD_FENCE_OWNER_FILENAME} 2>/dev/null)" = ${quotePosixShell(fence.token)} ]; then rm -rf "$la";`,
    `else mv -n "$la" ${lock} 2>/dev/null; fi; fi;`,
    `rmdir ${quotePosixShell(lockRoot)} 2>/dev/null; echo RELEASED`
  ].join(' ')
}

function journalFenceStamp(token: string): string {
  return `"fenceToken": ${JSON.stringify(token)}`
}
