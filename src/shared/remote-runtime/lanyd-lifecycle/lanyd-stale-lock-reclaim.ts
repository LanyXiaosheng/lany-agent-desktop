/** Explicit lock recovery for cases automatic startup cannot judge, such as shared-home reboot (#32177).
 * Dependency-free so clients, CLI and launcher share the command/result. */
import { quotePosixShellUnlessPlain } from '../../shell/launch/shell-argument-quoting'
import { isBunCompiledExecutable } from '../../runtime/bun-compiled-executable'

export const LANYD_RECLAIM_STALE_LOCK_FLAG = '--reclaim-stale-lock'
export const LANYD_STALE_LOCK_DATA_ROOT_FLAG = '--data-root'
/** Pin confirmation to dry-run evidence. Clients probe this flag in bundles; reclaim alone cannot confirm safely. */
export const LANYD_STALE_LOCK_EXPECT_NONCE_FLAG = '--expect-nonce'

/** `--json` prints one of these; the exit code names the status too. */
export type LanydStaleLockReclaimStatus = 'none' | 'eligible' | 'refused' | 'reclaimed'

export type LanydStaleLockEvidence = {
  pid: number
  host: string
  bootId: string
  currentBootId: string
  ageMinutes: number
  /** The record's own nonce, for `--expect-nonce`; absent from builds before the pin. */
  nonce?: string
}

// Why `none` is not 0: a command pointed at the wrong data root must never read as a recovery.
export const LANYD_STALE_LOCK_RECLAIM_EXIT_CODES: Record<LanydStaleLockReclaimStatus, number> = {
  reclaimed: 0,
  refused: 1,
  eligible: 2,
  none: 4
}

/** Managed hosts lack lany/lanyd on PATH, so pasteable hints must name the holder’s runtime, entry and data root. */
export type LanydReclaimHintRuntime = { execPath: string; entry: string | undefined }

export function lanydStaleLockReclaimCommand(
  dataRoot: string,
  runtime: LanydReclaimHintRuntime | null
): string {
  const program =
    runtime?.entry && isBunCompiledExecutable(runtime.entry)
      ? quotePosixShellUnlessPlain(runtime.execPath)
      : runtime?.entry
        ? `${quotePosixShellUnlessPlain(runtime.execPath)} ${quotePosixShellUnlessPlain(runtime.entry)}`
        : 'lany serve'
  return `${program} ${LANYD_RECLAIM_STALE_LOCK_FLAG} ${LANYD_STALE_LOCK_DATA_ROOT_FLAG} ${quotePosixShellUnlessPlain(dataRoot)}`
}
