// Resumed stale holders must prove their generation on-host before every step, preventing writes or release under a successor's fence.
import { AsyncLocalStorage } from 'node:async_hooks'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { isSshCommandExitError } from '../../ssh/remote-exec/remote-exec-command'

export const LANYD_FENCE_OWNER_FILENAME = '.lany-fence-owner'
export const LANYD_FENCE_LOST_MARKER = '__LANYD_FENCE_LOST__'
/** EX_TEMPFAIL: this superseded generation cannot retry its step. */
export const LANYD_FENCE_LOST_EXIT = 75

export type LanydFence = { lockDir: string; token: string }

const scope = new AsyncLocalStorage<LanydFence>()

export function runWithLanydFence<T>(fence: LanydFence, run: () => Promise<T>): Promise<T> {
  return scope.run(fence, run)
}

export function currentLanydFence(): LanydFence | null {
  return scope.getStore() ?? null
}

export class LanydFenceLostError extends Error {
  constructor() {
    super(
      "This run's activation fence was taken over by another run, so it stopped before changing the host."
    )
    this.name = 'LanydFenceLostError'
  }
}

export function posixLanydFenceOwnedTest(fence: LanydFence): string {
  const owner = quotePosixShell(
    `${fence.lockDir.replace(/\/+$/u, '')}/${LANYD_FENCE_OWNER_FILENAME}`
  )
  return `[ "$(cat ${owner} 2>/dev/null)" = ${quotePosixShell(fence.token)} ]`
}

export function posixLanydFenceGuard(fence: LanydFence): string {
  return `${posixLanydFenceOwnedTest(fence)} || { echo ${LANYD_FENCE_LOST_MARKER}; exit ${LANYD_FENCE_LOST_EXIT}; };`
}

/** Use exit status and stdout; error messages quote commands containing the marker even when no guard failed. */
export function isLanydFenceLost(error: unknown): boolean {
  if (!isSshCommandExitError(error)) {
    return false
  }
  // `powershell -Command` reports any nonzero native exit as 1.
  const exited = error.exitCode === LANYD_FENCE_LOST_EXIT || error.exitCode === 1
  return exited && error.stdout.trim().split(/\r?\n/u).at(-1) === LANYD_FENCE_LOST_MARKER
}
