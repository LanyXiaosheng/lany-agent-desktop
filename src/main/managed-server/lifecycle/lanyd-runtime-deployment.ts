// Target claims preserve environment identity so interrupted deploys resume the same registration.
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { randomUUID } from 'node:crypto'
import { assertRuntimeEnvironmentNotReconciling } from '../../../shared/remote-runtime/host-catalog/runtime-environment-reconciliation-record'
import { listEnvironments } from '../../../shared/remote-runtime/host-store/runtime-environment-store'
import { addManagedLanydEnvironment } from '../../../shared/remote-runtime/host-store/runtime-environment-managed-lanyd-store'
import {
  getLanydSshDeployment,
  redactRuntimeEnvironment
} from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import {
  LANYD_MANAGED_REMOTE_PORT,
  type LanydManagedDeferral,
  type LanydManagedDeployResult
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import { getManagedLanydFenceEnvironmentId } from '../../../shared/remote-runtime/ssh/managed-lanyd-ssh-owner'
import { runTargetLifecycle } from '../../ipc/ssh/ssh-target-lifecycle-queue'
import { materializeLanydArtifact } from '../../lanyd/artifact-slots/lanyd-artifact-materializer'
import {
  closeLanydManagedTunnel,
  ensureLanydManagedTunnel,
  startLanydManagedTunnel
} from './lanyd-managed-tunnel'
import { recoverInterruptedLanydActivation } from '../activation/lanyd-activation-recovery'
import { wakeAlreadyActiveLanyd } from './lanyd-already-active-wake'
import { readLanydActivationRecord } from '../activation/lanyd-activation-record-store'
import { resolveLanydRemoteContext, type LanydRemoteContext } from '../install/lanyd-remote-context'
import { deployLanyd } from '../install/lanyd-remote-deploy'
import { holdWslForSshUpgrade } from '../../wsl/execution/wsl-ssh-upgrade-hold'
import {
  adoptRunningLanydVersion,
  type LanydRunningAdoption
} from '../activation/lanyd-running-version-adoption'
import { readLocalFullVersion } from '../install/remote-versioned-install'

import { LANYD_ACTIVATION_POLICY_REFUSED_CODE } from '../activation/lanyd-installed-activation'
import { pruneManagedLanydVersions } from './lanyd-managed-version-gc'
import { tunneledLanydPairingCode } from './lanyd-tunneled-pairing'
import { resolveLanydMigrationFence } from '../../ssh/migration-source/lanyd-migration-source-fence'
import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import { findCollidingEnvironmentName } from '../../../shared/remote-runtime/host-catalog/runtime-environment-name-collision'
import { deployedLanydTunnelChecks } from './lanyd-managed-tunnel-identity'
import {
  isForceableLanydDeferral,
  managedLanydDeployPolicy,
  managedLanydSlot,
  probeManagedLanydReadiness,
  requireManagedLanydInfrastructure
} from './lanyd-managed-runtime-context'

export async function createManagedLanydEnvironment(
  userDataPath: string,
  args: {
    name: string
    sshTargetId: string
    force?: boolean
    signal?: AbortSignal
    migration?: boolean
  }
): Promise<LanydManagedDeployResult> {
  return runTargetLifecycle(args.sshTargetId, async () => {
    const { connectionManager, targetStore, claims } = requireManagedLanydInfrastructure()
    const environmentId =
      getManagedLanydFenceEnvironmentId(targetStore.getTarget(args.sshTargetId)) ?? randomUUID()
    // Duplicate/name checks before an add: a crash-zeroed list (#18766) must read as empty here.
    const environments = await listEnvironments(userDataPath, { recoverBlankStore: true })
    const registered = environments.find((entry) => entry.id === environmentId)
    if (registered) {
      assertRuntimeEnvironmentNotReconciling(registered)
      if (getLanydSshDeployment(registered)?.sshTargetId !== args.sshTargetId) {
        throw new Error('The SSH target is owned by a server that is not deployed on it.')
      }
    }
    const namesake = findCollidingEnvironmentName(
      environments.filter((entry) => entry.id !== environmentId),
      args.name
    )
    if (namesake) {
      throw new Error(`A server named "${namesake.name}" already exists.`)
    }
    const current = targetStore.getTarget(args.sshTargetId)
    if (args.migration) {
      assertMigrationFence(userDataPath, current, environmentId, args.name)
    }
    const claimed = claims.claim(args.sshTargetId, environmentId, {
      ...(args.migration ? {} : { deployName: args.name }),
      ownerRecorded:
        Boolean(args.migration) || Boolean(current?.lanydProvisioning) || Boolean(registered)
    })
    await claims.flush(args.signal)
    const targetGeneration = claimed.generation
    if (targetGeneration === undefined) {
      throw new Error(
        'The SSH registration for this host’s Lany Agent server has no durable generation.'
      )
    }
    if (registered && getLanydSshDeployment(registered)?.sshTargetGeneration !== targetGeneration) {
      throw new Error(
        'The saved Lany Agent server for this host has a stale SSH target generation.'
      )
    }
    let environmentRegistered = false
    try {
      const connection = await connectionManager.connect(claimed)
      let context = await resolveLanydRemoteContext(claimed, connection, args.signal)
      const slot = managedLanydSlot(context, LANYD_MANAGED_REMOTE_PORT, args.signal)
      const recovery = await recoverInterruptedLanydActivation(slot)
      if (recovery.outcome === 'pending' || recovery.outcome === 'refused') {
        throw new Error(recovery.reason)
      }
      if (recovery.outcome === 'recovered') {
        context = { ...context, activationRecord: await readLanydActivationRecord(slot) }
      }
      if (registered) {
        environmentRegistered = true
        const current = await ensureLanydManagedTunnel(userDataPath, registered.id)
        const activeVersion = context.activationRecord.active
        if (!activeVersion) {
          throw new Error('This host’s Lany Agent server has no active runtime version.')
        }
        return {
          outcome: 'already-current',
          environment: redactRuntimeEnvironment(current),
          activeVersion
        }
      }
      const localLanydDir = await materializeLanydArtifact(context.serverTarget, {
        signal: args.signal
      })
      // Adopt before upload: only the paired incumbent can count terminals; redeploy would defer.
      const localVersion = readLocalFullVersion(localLanydDir)
      const adopted = args.force
        ? null
        : await adoptRunningLanydVersion(slot, context.activationRecord, localVersion)
      const { active } = context.activationRecord
      if (!adopted && !args.force && active && active !== localVersion) {
        // Wake may observe a peer's changed record; census admission must use that same record.
        context = { ...context, activationRecord: await readLanydActivationRecord(slot) }
      }
      const serving: DeployedLanyd | LanydManagedDeferral =
        adopted ??
        (await deployOwnLanyd(context, { ...slot, conn: connection }, localLanydDir, args))
      if ('outcome' in serving) {
        return serving
      }
      // Read the bound port: the preferred port may belong to another host process.
      const tunnel = deployedLanydTunnelChecks(serving.readiness, serving.reprobe)
      const localPort = await startLanydManagedTunnel(
        environmentId,
        claimed,
        connection,
        tunnel.remotePort,
        { ...tunnel, preferredPort: LANYD_MANAGED_REMOTE_PORT }
      )
      const environment = await addManagedLanydEnvironment(userDataPath, {
        id: environmentId,
        name: args.name,
        pairingCode: tunneledLanydPairingCode(tunnel.readiness(), localPort),
        lanydDeployment: {
          sshTargetId: claimed.id,
          sshTargetGeneration: targetGeneration,
          localPort,
          remotePort: LANYD_MANAGED_REMOTE_PORT
        }
      })
      environmentRegistered = true
      return {
        outcome: serving.created ? 'created' : 'already-current',
        environment: redactRuntimeEnvironment(environment),
        activeVersion: serving.version
      }
    } finally {
      if (!environmentRegistered) {
        await closeLanydManagedTunnel(environmentId).catch(() => undefined)
      }
    }
  })
}

type DeployedLanyd = LanydRunningAdoption & { created?: true }

async function deployOwnLanyd(
  context: LanydRemoteContext<SshTarget>,
  slot: ReturnType<typeof managedLanydSlot>,
  localLanydDir: string,
  args: { force?: boolean; signal?: AbortSignal }
): Promise<DeployedLanyd | LanydManagedDeferral> {
  // Windows can idle out a loopback WSL distro mid-upload; keep it running for this deploy.
  const hold = await holdWslForSshUpgrade(context, args.signal)
  try {
    return await deployHeldLanyd(context, slot, localLanydDir, args)
  } finally {
    hold?.release()
  }
}

async function deployHeldLanyd(
  context: LanydRemoteContext<SshTarget>,
  slot: ReturnType<typeof managedLanydSlot>,
  localLanydDir: string,
  args: { force?: boolean; signal?: AbortSignal }
): Promise<DeployedLanyd | LanydManagedDeferral> {
  const appVersion = getAppEnvironment().getVersion()
  const deployResult = await deployLanyd({
    ...slot,
    localLanydDir,
    target: context.serverTarget,
    ...managedLanydDeployPolicy(context, appVersion, args.force ? 'force' : 'connect'),
    force: args.force,
    appVersion
  })
  if (deployResult.outcome === 'installed-not-activated') {
    return {
      outcome: 'deferred',
      candidateVersion: deployResult.fullVersion,
      code: deployResult.code,
      reason: deployResult.reason,
      ...(deployResult.liveTerminals !== undefined
        ? { liveTerminals: deployResult.liveTerminals }
        : {}),
      forceable:
        isForceableLanydDeferral(deployResult) ||
        deployResult.code === LANYD_ACTIVATION_POLICY_REFUSED_CODE
    }
  }
  if (deployResult.outcome === 'already-active') {
    await wakeAlreadyActiveLanyd(slot)
  }
  const reprobe = () =>
    probeManagedLanydReadiness(context, localLanydDir, deployResult.fullVersion, args.signal)
  const readiness = await reprobe()
  await pruneManagedLanydVersions({
    slot,
    serverTarget: context.serverTarget,
    activeVersion: deployResult.fullVersion,
    readiness
  })
  return {
    version: deployResult.fullVersion,
    readiness,
    reprobe,
    ...(deployResult.outcome === 'already-active' ? {} : { created: true as const })
  }
}

function assertMigrationFence(
  userDataPath: string,
  target: SshTarget | undefined,
  environmentId: string,
  name: string
): void {
  const fence = target ? resolveLanydMigrationFence(userDataPath, target) : null
  if (
    fence?.state !== 'fenced' ||
    fence.cutover.destinationEnvironmentId !== environmentId ||
    fence.cutover.destinationName !== name
  ) {
    throw new Error('lanyd_migration_fence_required')
  }
}
