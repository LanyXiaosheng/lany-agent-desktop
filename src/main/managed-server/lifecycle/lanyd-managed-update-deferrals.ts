import type { LanydManagedDeferral } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import type { LanydActivationRecord } from '../activation/lanyd-activation-record'

type RecordedDeferral = LanydManagedDeferral & { deferredAt: string }

/** Which activation a host is on: a version alone repeats when a host moves away and back. */
export type LanydIncumbent = Pick<LanydActivationRecord, 'active' | 'activatedAt'>

type StoredDeferral = RecordedDeferral & {
  /** The host's activation when the deferral was recorded. */
  incumbentAtDeferral: LanydIncumbent
}

const deferrals = new Map<string, StoredDeferral>()

export function recordManagedLanydUpdateDeferral(
  environmentId: string,
  deferral: LanydManagedDeferral,
  incumbent: LanydIncumbent,
  now = new Date()
): void {
  deferrals.set(environmentId, {
    ...deferral,
    deferredAt: now.toISOString(),
    incumbentAtDeferral: { active: incumbent.active, activatedAt: incumbent.activatedAt }
  })
}

export function clearManagedLanydUpdateDeferral(environmentId: string): void {
  deferrals.delete(environmentId)
}

/** Forget a deferral once the host's activation moves, since it described a host state that is gone
 *  (builds of one release differ only by an unorderable content hash, #38400), or once its candidate
 *  is the build the host runs, since nothing is left to update. */
export function currentManagedLanydUpdateDeferral(
  environmentId: string,
  incumbent: LanydIncumbent
): RecordedDeferral | null {
  const stored = deferrals.get(environmentId)
  if (!stored) {
    return null
  }
  const { incumbentAtDeferral, ...deferral } = stored
  if (
    incumbent.active === deferral.candidateVersion ||
    incumbentAtDeferral.active !== incumbent.active ||
    incumbentAtDeferral.activatedAt !== incumbent.activatedAt
  ) {
    clearManagedLanydUpdateDeferral(environmentId)
    return null
  }
  return deferral
}
