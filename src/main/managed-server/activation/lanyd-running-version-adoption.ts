/** Pair with an already-running foreign build before considering update; an unpaired first deploy cannot census its terminals. */
import type { ServeReadiness } from '../../server/serve-readiness'
import type { LanydManagedDeferral } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { lanydActivationFenceRefusal } from './lanyd-activation-fence-hold'
import { LanydActiveReadinessError, probeActiveLanydReadiness } from './lanyd-active-readiness'
import type { LanydActivationRecord } from './lanyd-activation-record'
import { readLanydActivationRecord } from './lanyd-activation-record-store'
import { wakeStoppedManagedLanyd } from '../lifecycle/lanyd-managed-wake'
import { refreshManagedLanydSshAuthSock } from '../install/lanyd-ssh-auth-sock'
import { resolveLanydSlotIdentity, type LanydSlotOptions } from './lanyd-recovery-slot'

export type LanydRunningAdoption = {
  version: string
  readiness: ServeReadiness
  /** Reads the adopted slot's readiness again, e.g. after it rebinds its port. */
  reprobe: () => Promise<ServeReadiness>
}

/** No foreign activation returns null for normal deploy. A held peer fence defers: deploying without pairing would only fail census (#28833). */
export async function adoptRunningLanydVersion(
  slot: LanydSlotOptions,
  record: LanydActivationRecord,
  localVersion: string,
  retryClearedFence = true
): Promise<LanydRunningAdoption | LanydManagedDeferral | null> {
  if (!record.active || record.active === localVersion) {
    return null
  }
  // Wake only on proven server exit; idle stops leave daemon terminals alive.
  const wake = await wakeStoppedManagedLanyd(slot)
  switch (wake.outcome) {
    // Another desktop stopped it meanwhile; the deploy's own gates decide.
    case 'not-activated':
      return null
    case 'fenced': {
      // E.g. another desktop starting it after a reboot; a later connect pairs with it.
      const { cleared, ...refusal } = await lanydActivationFenceRefusal(slot, 'server start')
      if (cleared && retryClearedFence) {
        return adoptRunningLanydVersion(slot, record, localVersion, false)
      }
      return { outcome: 'deferred', candidateVersion: localVersion, ...refusal, forceable: false }
    }
    case 'unverifiable':
      throw new LanydActiveReadinessError(
        'unverifiable',
        `Lany Agent ${record.active} runs this host's server, but its process state is unverifiable, ` +
          'so it was left as it is. Try connecting again.'
      )
    case 'recovery-refused':
      throw new Error(wake.reason)
    case 'serving':
      await refreshManagedLanydSshAuthSock({
        connection: slot.conn,
        host: slot.host,
        userDataDir: slot.userDataDir,
        signal: slot.signal
      })
      break
    case 'started':
      break
  }
  // Re-read activation because wake follows peer changes to the current record.
  const active = (await readLanydActivationRecord(slot)).active
  if (!active || active === localVersion) {
    return null
  }
  const identity = await resolveLanydSlotIdentity(slot, active)
  const reprobe = () =>
    probeActiveLanydReadiness(
      { ...slot, remoteInstallDir: identity.remoteDir },
      { buildHash: identity.buildHash, fullVersion: identity.version }
    )
  return { version: active, readiness: await reprobe(), reprobe }
}
