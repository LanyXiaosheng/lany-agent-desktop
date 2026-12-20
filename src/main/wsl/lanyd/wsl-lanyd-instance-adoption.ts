/** Adopt serving unrecorded lanyd under the activation fence only when lock, readiness and installed build identify the same process. Never kill it without census; launching another loses the instance lock. Normal update admission handles version changes. */
import { LANYD_LOCK_FILE_NAME } from '../../lanyd/instance-lock/lanyd-instance-lock'
import {
  parseLanydInstanceLockRecord,
  type LanydLockRecord
} from '../../lanyd/instance-lock/lanyd-instance-lock-record'
import { compareLanydProcessIdentity } from '../../lanyd/instance-lock/lanyd-process-start-time'
import type { LanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record'
import {
  readLanydActivationRecord,
  writeLanydActivationRecord
} from '../../managed-server/activation/lanyd-activation-record-store'
import { evaluateLanydActivation } from '../../managed-server/activation/lanyd-activation-gate'
import { withLanydActivationLock } from '../../managed-server/activation/lanyd-activation-lock'
import { sameLanydActivationRecord } from '../../managed-server/activation/lanyd-activation-transaction'
import { readLanydActivationTransaction } from '../../managed-server/activation/lanyd-activation-transaction-store'
import { readRemoteLanydManagedStopTarget } from '../../managed-server/lifecycle/lanyd-managed-remote-stop'
import {
  lanydSlotDir,
  resolveLanydSlotIdentity,
  type LanydSlotOptions
} from '../../managed-server/activation/lanyd-recovery-slot'
import { LANYD_PID_FILENAME } from '../../managed-server/install/lanyd-remote-host-support'
import {
  parseLanydReadinessWaitOutput,
  readLanydReadinessNowCommand
} from '../../managed-server/install/lanyd-remote-readiness-wait'
import { readBoundedLanydRemoteRecord } from '../../managed-server/install/lanyd-remote-record-file'
import { execLanydRemote } from '../../managed-server/install/lanyd-remote-runtime-control'
import {
  LANYD_INSTALL_MODEL,
  remoteInstallDirName,
  remoteInstallVersionDirRegex
} from '../../managed-server/install/remote-install-model'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'
import {
  readWslGuestIdentity,
  wslGuestLanydIncarnation,
  type WslGuestIdentity
} from '../execution/wsl-guest-process-identity'
import type { WslLanydInstanceLockRead } from './wsl-lanyd-connect-state-snapshot'

const LOCK_RECORD_MAX_BYTES = 64 * 1024
const UNRECORDED_LANYD_CODE = 'wsl_lanyd_unrecorded_instance_unverifiable'

export type WslLanydAdoption =
  | { outcome: 'none' }
  | { outcome: 'adopted'; version: string; pid: number; record: LanydActivationRecord }

export class WslLanydUnrecordedInstanceError extends Error {
  readonly code = UNRECORDED_LANYD_CODE
  constructor(message: string) {
    super(message)
    this.name = 'WslLanydUnrecordedInstanceError'
  }
}

type LockHolder = { pid: number; version: string }

async function readLiveLockHolder(
  slot: LanydSlotOptions,
  preRead?: WslLanydInstanceLockRead
): Promise<LockHolder | null> {
  const lockPath = joinRemotePath(slot.host, slot.userDataDir, LANYD_LOCK_FILE_NAME)
  const read =
    preRead ?? (await readBoundedLanydRemoteRecord(slot, lockPath, LOCK_RECORD_MAX_BYTES))
  const lock = read.state === 'present' ? parseLanydInstanceLockRecord(read.raw) : null
  // Desktop-role or malformed locks identify no lanyd to adopt.
  if (!lock || lock.role === 'desktop') {
    return null
  }
  // Adopt only proven-live holders; otherwise let the host's instance lock arbitrate launch.
  // The snapshot's identity counts only if it was read for this same pid.
  const known =
    preRead?.state === 'present' && preRead.holder?.pid === lock.pid ? preRead.holder.guest : null
  return (await lockHolderLiveness(slot, lock, known)) === 'live'
    ? { pid: lock.pid, version: lock.version }
    : null
}

type LockHolderLiveness = 'live' | 'unverifiable' | 'exited'

/** A PID is no identity after a distro restart reuses it: the lock's boot id and start ticks are. */
async function lockHolderLiveness(
  slot: LanydSlotOptions,
  lock: LanydLockRecord,
  known: WslGuestIdentity | null = null
): Promise<LockHolderLiveness> {
  const guest = known ?? (await readWslGuestIdentity(slot.conn, lock.pid))
  if (!guest) {
    return 'unverifiable'
  }
  const incarnation = wslGuestLanydIncarnation(guest)
  // The guest answered, and no process has that PID.
  if (!incarnation) {
    return 'exited'
  }
  // Compare boot IDs case-insensitively because readers normalize them.
  const recorded = lock.bootId ? { ...lock, bootId: lock.bootId.toLowerCase() } : lock
  const verdict = compareLanydProcessIdentity(lock.pid, recorded, {
    incarnation: () => incarnation,
    // Ignore wall-clock starts: guest clocks jump after host sleep.
    startedAtMs: () => null,
    platform: 'linux'
  })
  return verdict === 'matches' ? 'live' : verdict === 'differs' ? 'exited' : 'unverifiable'
}

async function readSlotPid(slot: LanydSlotOptions, version: string): Promise<number | null> {
  const pidFile = joinRemotePath(slot.host, lanydSlotDir(slot, version), LANYD_PID_FILENAME)
  const raw = await execLanydRemote(slot, `cat ${quotePosixShell(pidFile)} 2>/dev/null || true`)
  const pid = Number.parseInt(raw.trim(), 10)
  return Number.isSafeInteger(pid) && pid > 0 ? pid : null
}

/** The holder's slot must publish readiness for this pid, from the build installed there. */
async function proveHolderServesItsSlot(slot: LanydSlotOptions, holder: LockHolder): Promise<void> {
  const label = `An lanyd (pid ${holder.pid}, ${holder.version}) is running in this distro but is not the recorded one`
  const dirName = remoteInstallDirName(LANYD_INSTALL_MODEL, holder.version)
  if (!remoteInstallVersionDirRegex(LANYD_INSTALL_MODEL).test(dirName)) {
    throw new WslLanydUnrecordedInstanceError(`${label}, and its version is not a slot name.`)
  }
  const target = await readRemoteLanydManagedStopTarget(slot, holder.version)
  if (target.state !== 'ready' || target.context.instance.pid !== holder.pid) {
    throw new WslLanydUnrecordedInstanceError(
      `${label}, and it cannot be identified: ${target.state === 'refused' ? target.reason : 'its readiness names another process.'}`
    )
  }
  const identity = await resolveLanydSlotIdentity(slot, holder.version)
  const readiness = parseLanydReadinessWaitOutput(
    slot.host,
    await execLanydRemote(slot, readLanydReadinessNowCommand(slot.host, identity.remoteDir))
  )
  const verdict = evaluateLanydActivation(
    readiness.state === 'ready' ? readiness.readiness : null,
    {
      buildHash: identity.buildHash,
      fullVersion: identity.version
    }
  )
  if (verdict.decision === 'reject') {
    throw new WslLanydUnrecordedInstanceError(`${label}, and ${verdict.reason}`)
  }
}

function adoptedRecord(
  record: LanydActivationRecord,
  version: string,
  now: Date
): LanydActivationRecord {
  if (record.active === version) {
    return record
  }
  const { activeAppVersion, previousAppVersion: _previousAppVersion, ...rest } = record
  return {
    ...rest,
    active: version,
    previous: record.active ?? record.previous,
    ...(record.active && activeAppVersion ? { previousAppVersion: activeAppVersion } : {}),
    activatedAt: now.toISOString(),
    // Prelaunch snapshot belongs to another activation; rollback must not restore it.
    snapshot: null
  }
}

/** Adopt lock owners missing from record/pid file only with proof; otherwise refuse rather than launch into an occupied instance lock. */
export async function adoptUnrecordedWslLanyd(
  slot: LanydSlotOptions,
  record: LanydActivationRecord,
  now: () => Date = () => new Date(),
  /** This connect's snapshot of the lock; the fenced re-check below always reads the host. */
  preReadLock?: WslLanydInstanceLockRead
): Promise<WslLanydAdoption> {
  const holder = await readLiveLockHolder(slot, preReadLock)
  if (!holder) {
    return { outcome: 'none' }
  }
  if (
    record.active === holder.version &&
    (await readSlotPid(slot, holder.version)) === holder.pid
  ) {
    return { outcome: 'none' }
  }
  await proveHolderServesItsSlot(slot, holder)
  return withLanydActivationLock(
    slot,
    async () => {
      const current = await readLanydActivationRecord(slot)
      if (!sameLanydActivationRecord(current, record)) {
        throw new WslLanydUnrecordedInstanceError(
          'The activation record changed while an unrecorded lanyd was being adopted. Retry.'
        )
      }
      if (await readLanydActivationTransaction(slot)) {
        throw new WslLanydUnrecordedInstanceError(
          'An interrupted activation is pending, so an unrecorded lanyd cannot be adopted yet.'
        )
      }
      const again = await readLiveLockHolder(slot)
      if (again?.pid !== holder.pid || again.version !== holder.version) {
        throw new WslLanydUnrecordedInstanceError(
          'The unrecorded lanyd changed while it was being adopted. Retry.'
        )
      }
      const pidFile = joinRemotePath(
        slot.host,
        lanydSlotDir(slot, holder.version),
        LANYD_PID_FILENAME
      )
      await execLanydRemote(
        slot,
        `(umask 077 && printf '%s\\n' ${String(holder.pid)} > ${quotePosixShell(pidFile)})`
      )
      const next = adoptedRecord(current, holder.version, now())
      if (next !== current) {
        await writeLanydActivationRecord(slot, next)
      }
      return {
        outcome: 'adopted' as const,
        version: holder.version,
        pid: holder.pid,
        record: next
      }
    },
    () => {
      throw new WslLanydUnrecordedInstanceError(
        'Another Lany Agent is changing this distro’s server, so an unrecorded lanyd cannot be adopted now.'
      )
    }
  )
}
