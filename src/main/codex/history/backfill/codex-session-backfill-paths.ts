import { join } from 'node:path'
import {
  getCodexSessionBackfillStateDirPath,
  getLanyManagedCodexHomePath,
  resolveLanyManagedCodexHomePath,
  getSystemCodexHomePath
} from '../../configuration/homes/codex-home-paths'
import type { CodexSessionBackfillPaths } from './codex-session-backfill-types'

/** Custom CODEX_HOME users need history where their own codex resume looks. */
export function resolveCodexSessionBackfillPaths(systemHome?: string): CodexSessionBackfillPaths {
  return resolveBackgroundBackfillPaths(systemHome, getLanyManagedCodexHomePath())
}

export function resolveBackgroundBackfillPaths(
  systemCodexHomePathOverride?: string,
  managedHome = resolveLanyManagedCodexHomePath()
): CodexSessionBackfillPaths {
  const stateDir = getCodexSessionBackfillStateDirPath()
  return {
    managedSessionsRoot: join(managedHome, 'sessions'),
    systemSessionsRoot: join(systemCodexHomePathOverride || getSystemCodexHomePath(), 'sessions'),
    auditLogPath: join(stateDir, 'audit.jsonl'),
    markerPath: join(stateDir, 'backfill-complete.json')
  }
}
