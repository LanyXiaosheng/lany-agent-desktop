import { uptime } from 'node:os'
import type { LanydUnexpectedExit } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-unexpected-exit'
import type { LanydLockRecord } from '../instance-lock/lanyd-instance-lock-record'

/** A reclaimed lanyd lock from this boot means that run died; without boot evidence a reboot cannot be ruled out. */
export function reclaimedUnexpectedExit(
  holder: LanydLockRecord,
  self: Pick<LanydLockRecord, 'bootId'>,
  // Linux reads the kernel boot time; elsewhere the OS uptime gives it.
  bootStartedAtMs: number = Date.now() - uptime() * 1000
): LanydUnexpectedExit | null {
  const sameBoot =
    holder.bootId && self.bootId
      ? holder.bootId === self.bootId
      : Date.parse(holder.acquiredAt) >= bootStartedAtMs
  return holder.role !== 'desktop' && sameBoot
    ? { pid: holder.pid, version: holder.version, acquiredAt: holder.acquiredAt }
    : null
}

let previousUnexpectedExit: LanydUnexpectedExit | null = null
let runFailed = false

/** A fatal stop keeps the instance lock, so the next start reports this run as unexpected. */
export function markLanydRunFailed(): void {
  runFailed = true
}

export function lanydRunFailed(): boolean {
  return runFailed
}

/** Set once from the startup lock acquisition, before readiness publishes health. */
export function recordLanydPreviousUnexpectedExit(exit: LanydUnexpectedExit | null): void {
  previousUnexpectedExit = exit
}

export function lanydPreviousUnexpectedExit(): LanydUnexpectedExit | null {
  return previousUnexpectedExit
}
