// Rollback restores a pre-activation snapshot: older builds may not understand newer state.
// Stop, rescue, restore, then launch; the rescue and fenced journal allow recovery of interrupted steps.
import { logLanydActivationOutcome } from '../activation/lanyd-activation-outcome-log'
import type { LanydHostTransport } from './lanyd-host-transport'
import type { LanydActivationRecord } from '../activation/lanyd-activation-record'
import type { LanydTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { LanydActivationVerdict } from '../activation/lanyd-activation-gate'
import type { LanydDaemonProtocolFacts } from '../activation/lanyd-daemon-protocol-crossing'
import { readLanydActivationRecord } from '../activation/lanyd-activation-record-store'
import { sameLanydActivationRecord } from '../activation/lanyd-activation-transaction'
import type { RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import {
  resolveLanydActivationReadinessTimeout,
  withLanydActivationLock
} from '../activation/lanyd-activation-lock'
import { lanydActivationFenceRefusal } from '../activation/lanyd-activation-fence-hold'
import { LANYD_STARTUP_READINESS_TIMEOUT_MS } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-profile-preflight'
import { rollbackLanydLocked } from '../lifecycle/lanyd-rollback-transition'

export type LanydRollbackOptions = {
  conn: LanydHostTransport
  host: RemoteHostPlatform
  remoteHome: string
  record: LanydActivationRecord
  nodePath: string
  userDataDir: string
  bindHost: string
  port: number
  census: LanydTerminalCensus
  /** Close terminal admission, then recount under the host lock; any failure is unverifiable. */
  recountCensus: (admissionFenceId?: string) => Promise<LanydTerminalCensus>
  /** Reopen admission if rollback leaves the incumbent serving. */
  releaseIncumbentAdmission: (admissionFenceId?: string) => Promise<void>
  /** Expected hash from the client's copy of the rollback target. */
  targetBuildHash: string
  /** Protocol facts from the same target bytes. */
  targetDaemonProtocol: LanydDaemonProtocolFacts
  readinessTimeoutMs?: number
  now?: () => Date
  sleep?: (ms: number) => Promise<void>
  signal?: AbortSignal
}

export type LanydRollbackResult =
  | { outcome: 'rolled-back'; target: string; discarded: string[]; verdict: LanydActivationVerdict }
  | { outcome: 'refused'; code: string; reason: string }
  | { outcome: 'failed'; code: string; reason: string }

export async function rollbackLanyd(input: LanydRollbackOptions): Promise<LanydRollbackResult> {
  const options = {
    ...input,
    readinessTimeoutMs: resolveLanydActivationReadinessTimeout(
      input.readinessTimeoutMs,
      LANYD_STARTUP_READINESS_TIMEOUT_MS
    )
  }
  return logLanydActivationOutcome(
    `rollback to ${options.record.previous ?? 'none'}`,
    () =>
      withLanydActivationLock(
        options,
        async (lock) => {
          if (
            !sameLanydActivationRecord(await readLanydActivationRecord(options), options.record)
          ) {
            return {
              outcome: 'refused',
              code: 'lanyd_rollback_record_changed',
              reason:
                'The host activation record changed while this rollback was waiting. Refresh the ' +
                'host state and review the new rollback target before trying again.'
            }
          }
          return rollbackLanydLocked(options, lock)
        },
        async () => {
          const { code, reason } = await lanydActivationFenceRefusal(options, 'rollback')
          return { outcome: 'refused', code, reason }
        }
      ),
    ['rolled-back']
  )
}
