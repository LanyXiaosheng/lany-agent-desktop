// Rollback restores a pre-activation snapshot: older builds may not understand newer state.
// Stop, rescue, restore, then launch; the rescue and fenced journal allow recovery of interrupted steps.
import { logOrcadActivationOutcome } from '../activation/lanyd-activation-outcome-log'
import type { OrcadHostTransport } from './lanyd-host-transport'
import type { OrcadActivationRecord } from '../activation/lanyd-activation-record'
import type { OrcadTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { OrcadActivationVerdict } from '../activation/lanyd-activation-gate'
import type { OrcadDaemonProtocolFacts } from '../activation/lanyd-daemon-protocol-crossing'
import { readOrcadActivationRecord } from '../activation/lanyd-activation-record-store'
import { sameOrcadActivationRecord } from '../activation/lanyd-activation-transaction'
import type { RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import {
  resolveOrcadActivationReadinessTimeout,
  withOrcadActivationLock
} from '../activation/lanyd-activation-lock'
import { orcadActivationFenceRefusal } from '../activation/lanyd-activation-fence-hold'
import { ORCAD_STARTUP_READINESS_TIMEOUT_MS } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-profile-preflight'
import { rollbackOrcadLocked } from '../lifecycle/lanyd-rollback-transition'

export type OrcadRollbackOptions = {
  conn: OrcadHostTransport
  host: RemoteHostPlatform
  remoteHome: string
  record: OrcadActivationRecord
  nodePath: string
  userDataDir: string
  bindHost: string
  port: number
  census: OrcadTerminalCensus
  /** Close terminal admission, then recount under the host lock; any failure is unverifiable. */
  recountCensus: (admissionFenceId?: string) => Promise<OrcadTerminalCensus>
  /** Reopen admission if rollback leaves the incumbent serving. */
  releaseIncumbentAdmission: (admissionFenceId?: string) => Promise<void>
  /** Expected hash from the client's copy of the rollback target. */
  targetBuildHash: string
  /** Protocol facts from the same target bytes. */
  targetDaemonProtocol: OrcadDaemonProtocolFacts
  readinessTimeoutMs?: number
  now?: () => Date
  sleep?: (ms: number) => Promise<void>
  signal?: AbortSignal
}

export type OrcadRollbackResult =
  | { outcome: 'rolled-back'; target: string; discarded: string[]; verdict: OrcadActivationVerdict }
  | { outcome: 'refused'; code: string; reason: string }
  | { outcome: 'failed'; code: string; reason: string }

export async function rollbackOrcad(input: OrcadRollbackOptions): Promise<OrcadRollbackResult> {
  const options = {
    ...input,
    readinessTimeoutMs: resolveOrcadActivationReadinessTimeout(
      input.readinessTimeoutMs,
      ORCAD_STARTUP_READINESS_TIMEOUT_MS
    )
  }
  return logOrcadActivationOutcome(
    `rollback to ${options.record.previous ?? 'none'}`,
    () =>
      withOrcadActivationLock(
        options,
        async (lock) => {
          if (
            !sameOrcadActivationRecord(await readOrcadActivationRecord(options), options.record)
          ) {
            return {
              outcome: 'refused',
              code: 'orcad_rollback_record_changed',
              reason:
                'The host activation record changed while this rollback was waiting. Refresh the ' +
                'host state and review the new rollback target before trying again.'
            }
          }
          return rollbackOrcadLocked(options, lock)
        },
        async () => {
          const { code, reason } = await orcadActivationFenceRefusal(options, 'rollback')
          return { outcome: 'refused', code, reason }
        }
      ),
    ['rolled-back']
  )
}
