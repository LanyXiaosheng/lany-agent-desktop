// Journal instance-bound stop under the activation fence; refuse live/unknown terminal census and deactivate only after proven exit.
import { randomUUID } from 'node:crypto'
import type { LanydActivationRecord } from '../activation/lanyd-activation-record'
import {
  readLanydActivationRecord,
  writeLanydActivationRecord
} from '../activation/lanyd-activation-record-store'
import { sameLanydActivationRecord } from '../activation/lanyd-activation-transaction'
import { writeLanydActivationTransaction } from '../activation/lanyd-activation-transaction-store'
import { withLanydActivationLock } from '../activation/lanyd-activation-lock'
import { lanydActivationFenceRefusal } from '../activation/lanyd-activation-fence-hold'
import { runFencedStop } from '../activation/lanyd-fenced-stop'
import {
  committedLanydDecommissionRecord,
  createLanydDecommissionTransaction,
  withLanydDecommissionProcessExited,
  withLanydDecommissionStopDispatched
} from '../lifecycle/lanyd-decommission-transaction'
import {
  createLanydManagedStopRequest,
  readRemoteLanydManagedStopTarget
} from '../lifecycle/lanyd-managed-remote-stop'
import { settleLanydDecommissionStop } from '../lifecycle/lanyd-decommission-stop'
import type { LanydSlotOptions } from '../activation/lanyd-recovery-slot'
import type { LanydDecommissionResult } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-decommission'
import {
  describeLanydLiveWork,
  LANYD_UPDATE_ADMISSION_FENCE_MS,
  type LanydTerminalCensus
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { LanydTerminalCensusRequestOptions } from '../lifecycle/lanyd-terminal-census-client'

type LanydDecommissionOptions = LanydSlotOptions & {
  /** Refuse if the host record changed since caller review. */
  record: LanydActivationRecord
  /** Fresh census must prove no live or uncounted terminals. */
  census: LanydTerminalCensus
  fencedCensus?: (options: LanydTerminalCensusRequestOptions) => Promise<LanydTerminalCensus>
  now?: () => Date
}

type Refusal = Extract<LanydDecommissionResult, { outcome: 'refused' }>

function refuse(verdict: Refusal['verdict'], code: string, reason: string): Refusal {
  return { outcome: 'refused', verdict, code, reason }
}

function censusRefusal(census: LanydTerminalCensus): Refusal | null {
  if (census.liveSessions === null) {
    return refuse(
      'unverifiable',
      'lanyd_decommission_census_unavailable',
      'The terminal daemon did not answer a session count, so decommissioning could end ' +
        'running work. Retry when the host answers.'
    )
  }
  if (census.liveSessions > 0) {
    return refuse(
      'live',
      'lanyd_decommission_terminals_running',
      `This host still has ${describeLanydLiveWork(census.liveSessions, census.liveRelays)}. ` +
        'Close them before decommissioning the server.'
    )
  }
  return null
}

export async function decommissionRemoteLanyd(
  options: LanydDecommissionOptions
): Promise<LanydDecommissionResult> {
  const now = options.now ?? ((): Date => new Date())
  return withLanydActivationLock(
    options,
    async (lock) => {
      const record = await readLanydActivationRecord(options)
      if (!sameLanydActivationRecord(record, options.record)) {
        return refuse(
          'unverifiable',
          'lanyd_decommission_record_changed',
          'The host activation record changed since it was reviewed. Refresh and try again.'
        )
      }
      const activeVersion = record.active
      if (!activeVersion) {
        return refuse(
          'unverifiable',
          'lanyd_decommission_nothing_active',
          'No lanyd version is active on this host, so there is nothing to decommission.'
        )
      }
      const census = censusRefusal(options.census)
      if (census) {
        return census
      }
      const target = await readRemoteLanydManagedStopTarget(options, activeVersion)
      if (target.state === 'refused') {
        return refuse(target.verdict, target.code, target.reason)
      }

      let transaction = createLanydDecommissionTransaction({
        transactionId: randomUUID(),
        recordBefore: { ...record, active: activeVersion },
        now: now()
      })
      const prepared = transaction
      const prepare = () => writeLanydActivationTransaction(options, prepared)
      const stale = (): Refusal =>
        refuse(
          'unverifiable',
          'lanyd_decommission_census_stale',
          'The terminal count may have gone stale before stopping the server. Retry when ready.'
        )
      const dispatch = async (admissionDeadline?: number, stillFenced?: () => boolean) => {
        lock.retainOnError()
        const stopRequest = createLanydManagedStopRequest(
          target.context,
          transaction.transactionId,
          admissionDeadline
        )
        // Persist the exact request before the command may deliver it.
        transaction = withLanydDecommissionStopDispatched(prepared, stopRequest, now())
        await writeLanydActivationTransaction(options, transaction)
        if (stillFenced && !stillFenced()) {
          await prepare()
          return { state: 'stale' as const }
        }
        return settleLanydDecommissionStop(options, stopRequest, stillFenced)
      }
      let settlement: Awaited<ReturnType<typeof dispatch>>
      const count = options.fencedCensus
      if (target.fencedManagedStop && count) {
        const fenced = await runFencedStop({
          admissionFenceId: transaction.transactionId,
          recountCensus: (admissionFenceId) =>
            count({ admissionFenceId, closeAdmissionForMs: LANYD_UPDATE_ADMISSION_FENCE_MS }),
          releaseIncumbentAdmission: async (admissionFenceId) => {
            await count({ admissionFenceId, closeAdmissionForMs: 0 })
          },
          now: () => now().getTime(),
          refuse: (recount) => censusRefusal(recount) ?? fencedCensusRefusal(recount),
          prepare,
          stale,
          stop: (stillFenced, deadline) => dispatch(deadline, stillFenced),
          stopMayHaveBeenSent: (result) => result.state === 'unsettled' || result.state === 'exited'
        })
        if ('refused' in fenced) {
          return fenced.refused
        }
        settlement = fenced.stopped
      } else {
        await prepare()
        settlement = await dispatch()
      }
      if (settlement.state === 'stale') {
        return stale()
      }
      if (settlement.state === 'withdrawn') {
        return refuse(settlement.verdict, 'lanyd_decommission_stop_withdrawn', settlement.reason)
      }
      if (settlement.state === 'unsettled') {
        lock.retain()
        return refuse(settlement.verdict, 'lanyd_decommission_stop_unsettled', settlement.reason)
      }
      transaction = withLanydDecommissionProcessExited(transaction, now())
      await writeLanydActivationTransaction(options, transaction)
      await writeLanydActivationRecord(options, committedLanydDecommissionRecord(transaction))
      return {
        outcome: 'decommissioned',
        version: activeVersion,
        retirement: settlement.retirement
      }
    },
    async () => {
      const refusal = await lanydActivationFenceRefusal(options, 'stop')
      return refuse('unverifiable', refusal.code, refusal.reason)
    }
  )
}

function fencedCensusRefusal(census: LanydTerminalCensus): Refusal | null {
  if (!census.admissionClosedUntil || census.chatSessions == null) {
    return refuse(
      'unverifiable',
      'lanyd_decommission_census_unavailable',
      'The server could not fence new launches and count live work. Retry when the host answers.'
    )
  }
  if (census.chatSessions > 0) {
    return refuse(
      'live',
      'lanyd_decommission_chats_running',
      'Chats are still running on this host. Close them before decommissioning the server.'
    )
  }
  return null
}
