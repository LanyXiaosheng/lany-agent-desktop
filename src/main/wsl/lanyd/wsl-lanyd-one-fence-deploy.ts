/**
 * A same-version WSL connect takes one activation fence instead of two: the deploy confirms the
 * slot is installed and skips its own fence, then the wake's fence re-reads the record and starts
 * the slot if it stopped. A fence the snapshot saw held, another version active by then, or a busy
 * fence all run the full deploy and wake, as before.
 */
import type { LanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record'
import { wakeExpectedLanydUnderOneFence } from '../../managed-server/lifecycle/lanyd-managed-wake'
import type {
  LanydDeployOptions,
  LanydDeployResult
} from '../../managed-server/install/lanyd-remote-deploy'
import type { LanydSlotOptions } from '../../managed-server/activation/lanyd-recovery-slot'

type DeployExtra = Pick<LanydDeployOptions, 'preRead' | 'sameVersionFencedByCaller'>

export async function deployWslLanydWithOneFence(
  slot: LanydSlotOptions,
  deploy: (extra: DeployExtra) => Promise<LanydDeployResult>,
  hinted: { preRead?: { record: LanydActivationRecord; fenceOpen: boolean } }
): Promise<{ deployed: LanydDeployResult; woken: boolean }> {
  if (!hinted.preRead?.fenceOpen) {
    return { deployed: await deploy(hinted), woken: false }
  }
  const first = await deploy({ ...hinted, sameVersionFencedByCaller: true })
  if (first.outcome !== 'already-active') {
    return { deployed: first, woken: false }
  }
  const wake = await wakeExpectedLanydUnderOneFence(slot, first.fullVersion)
  if (wake.outcome === 'replan' || wake.outcome === 'fenced') {
    // The host moved since the snapshot, so this deploy takes no hints.
    return { deployed: await deploy({}), woken: false }
  }
  if (wake.outcome === 'recovery-refused') {
    throw new Error(wake.reason)
  }
  return { deployed: first, woken: true }
}
