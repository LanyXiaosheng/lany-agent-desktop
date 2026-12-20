/** A slot this connect uploaded whose candidate then failed its start check is deleted, so the next connect re-uploads it instead of relaunching the same broken bytes. */
import { readLanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record-store'
import { lanydGcPinnedDirNames } from '../../managed-server/activation/lanyd-activation-record'
import {
  probeLanydSlotReadiness,
  provenLiveDaemonVersion
} from '../../managed-server/lifecycle/lanyd-managed-version-gc'
import { withLanydActivationLock } from '../../managed-server/activation/lanyd-activation-lock'
import { removeRemoteInstallVersionDir } from '../../managed-server/install/remote-install-gc'
import {
  LANYD_INSTALL_MODEL,
  remoteInstallDirName
} from '../../managed-server/install/remote-install-model'
import { readLanydGcTransactionPins } from '../../managed-server/activation/lanyd-gc-transaction-pins'
import {
  lanydSlotDir,
  type LanydSlotOptions
} from '../../managed-server/activation/lanyd-recovery-slot'
import type { LanydDeployResult } from '../../managed-server/install/lanyd-remote-deploy'
import { isWslLanydSlotInUse } from './wsl-lanyd-slot-process-probe'

export async function removeFailedFreshWslLanydInstall(
  slot: LanydSlotOptions,
  deployed: LanydDeployResult
): Promise<void> {
  if (
    deployed.outcome !== 'installed-not-activated' ||
    !deployed.startCheckFailed ||
    !deployed.freshlyInstalled
  ) {
    return
  }
  const version = deployed.fullVersion
  try {
    // Under the activation fence, so no activator can preflight or launch this slot meanwhile.
    const outcome = await withLanydActivationLock(
      slot,
      async () => {
        if (!(await mayRemove(slot, version))) {
          return 'pinned'
        }
        const removed = await removeRemoteInstallVersionDir(
          slot.conn,
          LANYD_INSTALL_MODEL,
          lanydSlotDir(slot, version),
          slot.host,
          { isDirLive: (dir) => isWslLanydSlotInUse(slot, dir) }
        )
        return removed ? 'removed' : 'in-use'
      },
      () => 'fenced'
    )
    console.warn(
      outcome === 'removed'
        ? `[wsl-lanyd] Removed lanyd ${version}, which failed its start check after install.`
        : `[wsl-lanyd] Kept failed lanyd ${version} (${outcome}): it may still be in use.`
    )
  } catch (error) {
    // The connect already failed; a cleanup error must not replace its reason.
    console.warn(`[wsl-lanyd] Could not remove failed lanyd ${version}:`, error)
  }
}

/** The GC's pins: active, rollback target, the active daemon's build and any journaled slot. */
async function mayRemove(slot: LanydSlotOptions, version: string): Promise<boolean> {
  const dirName = remoteInstallDirName(LANYD_INSTALL_MODEL, version)
  const record = await readLanydActivationRecord(slot)
  // Nothing active serves terminals; a daemon the rejected candidate left here is caught by the process probe.
  const liveDaemonVersion = record.active
    ? provenLiveDaemonVersion(await probeLanydSlotReadiness(slot, record.active))
    : null
  if (liveDaemonVersion === undefined) {
    return false
  }
  if (lanydGcPinnedDirNames(record, liveDaemonVersion).includes(dirName)) {
    return false
  }
  const transaction = await readLanydGcTransactionPins(slot, { callerHoldsFence: true })
  return transaction.state === 'pinned' && !transaction.dirNames.includes(dirName)
}
