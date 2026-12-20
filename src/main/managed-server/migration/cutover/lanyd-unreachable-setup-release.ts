/** Release conversion setups stranded before staging by refused SSH forwarding. Stop any activated slot, unregister, then use undeployed-fence release; source rows remain intact for retry. */
import { listEnvironments } from '../../../../shared/remote-runtime/host-store/runtime-environment-store'
import { removeManagedLanydEnvironment } from '../../../../shared/remote-runtime/host-store/runtime-environment-managed-lanyd-store'
import { findLanydMigrationSourceCutoverForTarget } from '../../../persistence/migrating-lanyd-catalog/cutover-journals/lanyd-migration-cutover-journal'
import { releaseUndeployedMigrationFence } from '../../../ssh/migration-source/lanyd-migration-source-fence'
import { closeLanydManagedTunnel } from '../../lifecycle/lanyd-managed-tunnel'
import type { SshTargetLanydClaims } from '../../../ssh/targets/ssh-target-lanyd-claims'
import { withLanydActivationLock } from '../../activation/lanyd-activation-lock'
import { withDeactivatedVersionCommitted } from '../../activation/lanyd-activation-record'
import {
  readLanydActivationRecord,
  writeLanydActivationRecord
} from '../../activation/lanyd-activation-record-store'
import { managedLanydSlot } from '../../lifecycle/lanyd-managed-runtime-context'
import { resolveLanydRemoteContext } from '../../install/lanyd-remote-context'
import { lanydStopFreedTheHost } from '../../install/lanyd-remote-process-control'
import { lanydSlotDir, stopLanydSlot } from '../../activation/lanyd-recovery-slot'

import {
  getSshConnectionManager,
  getSshTargetRegistryStore
} from '../../../ssh/targets/ssh-target-registry'
import { errorMessage } from '../../../../shared/errors/error-message'

export async function releaseUnreachableLanydSetup(args: {
  userDataPath: string
  claims: SshTargetLanydClaims
  targetId: string
  signal?: AbortSignal
}): Promise<void> {
  const cutover = findLanydMigrationSourceCutoverForTarget(args.userDataPath, args.targetId)
  // Staged/committed destinations require their own evidence before release.
  if (cutover?.phase !== 'source-fenced') {
    return
  }
  const environmentId = cutover.destinationEnvironmentId
  await closeLanydManagedTunnel(environmentId).catch(() => undefined)
  await stopStrandedLanyd(args.targetId, args.signal).catch((error: unknown) => {
    console.warn(`[lanyd] Could not stop the unreachable setup's server: ${errorMessage(error)}`)
  })
  const isRegistered = async (id: string): Promise<boolean> =>
    (await listEnvironments(args.userDataPath)).some((entry) => entry.id === id)
  // Unregister first so an interrupted release leaves a recoverable undeployed fence.
  if (await isRegistered(environmentId)) {
    await removeManagedLanydEnvironment(args.userDataPath, environmentId)
  }
  await releaseUndeployedMigrationFence({
    userDataPath: args.userDataPath,
    claims: args.claims,
    targetId: args.targetId,
    isDestinationRegistered: isRegistered,
    signal: args.signal
  })
}

/** Clear active only after proven slot exit; daemon terminals may outlive it. */
async function stopStrandedLanyd(targetId: string, signal?: AbortSignal): Promise<void> {
  const target = getSshTargetRegistryStore()?.getTarget(targetId)
  const connectionManager = getSshConnectionManager()
  if (!target || !connectionManager) {
    return
  }
  const context = await resolveLanydRemoteContext(
    target,
    await connectionManager.connect(target),
    signal
  )
  if (!context.activationRecord.active) {
    return
  }
  // Port is irrelevant because this recovery never launches a slot.
  const slot = managedLanydSlot(context, 0, signal)
  await withLanydActivationLock(
    slot,
    async () => {
      const record = await readLanydActivationRecord(slot)
      if (!record.active) {
        return
      }
      const stopped = await stopLanydSlot(slot, lanydSlotDir(slot, record.active), false)
      if (lanydStopFreedTheHost(stopped)) {
        await writeLanydActivationRecord(slot, withDeactivatedVersionCommitted(record))
      }
    },
    () => undefined
  )
}
