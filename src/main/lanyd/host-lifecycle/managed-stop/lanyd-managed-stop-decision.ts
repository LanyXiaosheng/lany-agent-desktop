// Exclusive hard links arbitrate stop versus cancel; cancel cannot succeed once dispatch wins.
import { linkSync, rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { writeDurableSecureJsonFile } from '../../../../shared/secure-storage/secure-file'
import {
  LanydManagedStopDecisionSchema,
  LanydManagedStopRequestSchema,
  type LanydManagedStopDecision,
  type LanydManagedStopRequest
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import { lanydStopReceiptPath, readLanydStopReceipt } from './lanyd-completed-stop-receipt'
import { hasErrorCode } from '../../../daemon/endpoint/identity/daemon-process-inspection'

type LanydManagedStopDecisionValue = LanydManagedStopDecision['decision']

export function readLanydManagedStopDecision(
  request: LanydManagedStopRequest
): LanydManagedStopDecisionValue | null {
  return readLanydStopReceipt(request, 'decision', LanydManagedStopDecisionSchema)?.decision ?? null
}

export function claimLanydManagedStopDecision(
  input: LanydManagedStopRequest,
  decision: LanydManagedStopDecisionValue
): LanydManagedStopDecisionValue
export function claimLanydManagedStopDecision(
  input: LanydManagedStopRequest,
  decision: LanydManagedStopDecisionValue,
  mayClaim: () => boolean
): LanydManagedStopDecisionValue | null
export function claimLanydManagedStopDecision(
  input: LanydManagedStopRequest,
  decision: LanydManagedStopDecisionValue,
  mayClaim?: () => boolean
): LanydManagedStopDecisionValue | null {
  const request = LanydManagedStopRequestSchema.parse(input)
  const path = lanydStopReceiptPath(request, 'decision')
  const staged = `${path}.${process.pid}.${randomUUID()}.staged`
  const record: LanydManagedStopDecision = {
    schemaVersion: 1,
    kind: 'lanyd_managed_stop_decision',
    request,
    decision
  }
  if (!writeDurableSecureJsonFile(staged, record)) {
    rmSync(staged, { force: true })
    throw new Error('lanyd_managed_stop_decision_permissions_unconfirmed')
  }
  try {
    const canClaim = mayClaim?.() ?? true
    if (canClaim) {
      try {
        linkSync(staged, path)
        return decision
      } catch (error) {
        if (!hasErrorCode(error, 'EEXIST')) {
          throw error
        }
      }
    }
    // Expiration prevents a new claim. A committed decision still owns the stop.
    const standing = readLanydManagedStopDecision(request)
    if (!standing && canClaim) {
      throw new Error('lanyd_managed_stop_decision_unverifiable')
    }
    return standing
  } finally {
    try {
      rmSync(staged, { force: true })
    } catch (error) {
      console.warn('[lanyd] could not remove staged managed-stop decision:', error)
    }
  }
}
