import { rmSync } from 'node:fs'
import type {
  LanydManagedStopCancellation,
  LanydManagedStopRequest
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import { claimLanydManagedStopDecision } from './lanyd-managed-stop-decision'
import {
  lanydManagedStopRequestPath,
  readLanydManagedStopRequest
} from './lanyd-managed-stop-request'

/** Dispatched stops cannot be canceled; their completion verdict remains authoritative. */
export function cancelLanydManagedStop(
  request: LanydManagedStopRequest,
  standingCancellation: 'canceled' | null = null
): LanydManagedStopCancellation['outcome'] {
  const outcome = standingCancellation ?? claimLanydManagedStopDecision(request, 'canceled')
  if (outcome === 'canceled') {
    withdrawLanydManagedStopRequest(request)
  }
  return outcome
}

export function withdrawLanydManagedStopRequest(request: LanydManagedStopRequest): void {
  const path = lanydManagedStopRequestPath(request.instance)
  try {
    if (readLanydManagedStopRequest(path).transactionId === request.transactionId) {
      rmSync(path, { force: true })
    }
  } catch {
    // The persisted decision fences this transaction even if its request is gone.
  }
}
