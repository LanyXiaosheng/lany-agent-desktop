/** Which census an activation may plan on, and when it asks the candidate which daemons are alive. */
import type { LanydDeployOptions } from '../install/lanyd-remote-deploy'
import type { LanydActivationRecord } from './lanyd-activation-record'
import { planLanydUpdate, type LanydUpdateForce } from './lanyd-update-plan'
import {
  isAnsweredLanydTerminalCensus,
  type LanydTerminalCensus,
  UNVERIFIABLE_LANYD_TERMINAL_CENSUS
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import {
  censusNeedsHostDaemonProtocols,
  CURRENT_LANYD_DAEMON_PROTOCOL
} from './lanyd-daemon-protocol-crossing'

export type LanydUpdatePlan = ReturnType<typeof planLanydUpdate>

export function countedLockedRecord(
  options: Pick<LanydDeployOptions, 'censusRecord'>,
  record: LanydActivationRecord
): boolean {
  const counted = options.censusRecord
  return (
    !counted || (counted.active === record.active && counted.activatedAt === record.activatedAt)
  )
}

/** A census of another incumbent cannot authorize stopping this one. */
export function censusForLockedRecord(
  options: Pick<LanydDeployOptions, 'censusRecord' | 'census'>,
  record: LanydActivationRecord
): LanydTerminalCensus {
  return countedLockedRecord(options, record) ? options.census : UNVERIFIABLE_LANYD_TERMINAL_CENSUS
}

/** Old hosts cannot name mixed generations, nor a dead daemon count sessions; the candidate can. */
export function asksCandidateForLiveDaemons(
  census: LanydTerminalCensus,
  force: LanydUpdateForce | undefined
): boolean {
  // Only full force probes an uncounted census: a failed probe must not mark a deferred host incompatible.
  return (
    censusNeedsHostDaemonProtocols(census) ||
    // A stopped incumbent leaves only daemons to rule out, and only the candidate can (#52171).
    census.incumbentStopped === true ||
    (force === true && census.liveSessions === null && isAnsweredLanydTerminalCensus(census))
  )
}

/** Whether a deferral may still clear once the candidate names the live daemons. */
export function awaitsCandidateDaemonProbe(
  census: LanydTerminalCensus,
  plan: LanydUpdatePlan,
  asksCandidate: boolean
): boolean {
  return (
    asksCandidate &&
    plan.action === 'defer' &&
    (plan.code === 'lanyd_update_daemon_protocol_unverifiable' || census.incumbentStopped === true)
  )
}

export function lanydUpdatePlanner(
  record: LanydActivationRecord,
  candidateVersion: string,
  force: LanydUpdateForce | undefined
): (census: LanydTerminalCensus, hostDaemonProtocols?: readonly number[]) => LanydUpdatePlan {
  return (census, hostDaemonProtocols) =>
    planLanydUpdate({
      record,
      candidateVersion,
      census,
      candidateDaemonProtocol: CURRENT_LANYD_DAEMON_PROTOCOL,
      ...(hostDaemonProtocols ? { hostDaemonProtocols } : {}),
      ...(force !== undefined ? { force } : {})
    })
}
