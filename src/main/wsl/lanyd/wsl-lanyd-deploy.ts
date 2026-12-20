import type { WslHostDeferredUpdate } from '../../../shared/remote-runtime/wsl-hosts/wsl-host-types'
import type { WslLanydLaunch, WslLanydDeployOptions } from './wsl-lanyd-launch-contract'
/** D1/D2b/D8 reuse SSH installation, activation journals/fences and admission over wsl.exe. C5 pairs through the reported loopback port. */
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { LANYD_MANAGED_REMOTE_PORT } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import type { ServeReadiness } from '../../server/serve-readiness'
import { recoverInterruptedLanydActivation } from '../../managed-server/activation/lanyd-activation-recovery'
import { readLanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record-store'
import { materializeLanydArtifact } from '../../lanyd/artifact-slots/lanyd-artifact-materializer'
import type { LanydHostTransport } from '../../managed-server/install/lanyd-host-transport'
import { lanydBoundPort } from '../../managed-server/lifecycle/lanyd-managed-bound-port'
import { managedLanydSlot } from '../../managed-server/lifecycle/lanyd-managed-runtime-context'
import { isWaitingLanydUpdateDeferral } from '../../managed-server/lifecycle/lanyd-managed-auto-update'
import { clearLanydUpdateFailedThisLaunch } from '../../managed-server/lifecycle/lanyd-managed-update-failure-memory'
import type { LanydUpdateIntent } from '../../managed-server/lifecycle/lanyd-managed-update-decision'
import type { LanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record'
import { errorMessage } from '../../../shared/errors/error-message'
import { pruneWslLanydVersionsUntilClean } from './wsl-lanyd-version-gc-memo'
import { pruneSupersededLanydCandidates } from '../../managed-server/lifecycle/lanyd-managed-version-gc'
import { wakeAlreadyActiveLanyd } from '../../managed-server/lifecycle/lanyd-already-active-wake'
import { LanydActiveReadinessError } from '../../managed-server/activation/lanyd-active-readiness'
import { WslDistroNotRunningError } from './wsl-lanyd-connection-errors'
import { refuseUninstalled } from './wsl-lanyd-install-refusal'
import {
  deployLanyd,
  type LanydDeployOptions
} from '../../managed-server/install/lanyd-remote-deploy'
import { isWslMoveUnderwayOnHost } from '../../persistence/moving-wsl-projects/orchestration/wsl-move-running-moves'
import { readLocalFullVersion } from '../../managed-server/install/remote-versioned-install'
import { createWslDistroHolder } from '../discovery/wsl-distro-holder'

import { defaultWslLanydEnvironmentId, wslLanydHostTarget } from './wsl-lanyd-environment-id'
import { readWslDistroRegistryIdShared } from '../discovery/wsl-distro-registry-id'
import type { WslLanydHostTarget } from './wsl-lanyd-host-target'
import { createWslLanydHostTransport } from './wsl-lanyd-host-transport'
import { holdWslDistroWithContext } from './wsl-lanyd-held-context'
import { deployWslLanydWithOneFence } from './wsl-lanyd-one-fence-deploy'
import { removeFailedFreshWslLanydInstall } from './wsl-lanyd-failed-install-removal'
import {
  probeWslActiveLanyd,
  readWslLanydPid,
  type WslLanydLaunchMode
} from './wsl-lanyd-active-probe'
import { relaunchAsWslHost } from './wsl-lanyd-host-relaunch'
import { wslLanydConnectStateHints } from './wsl-lanyd-connect-state-snapshot'
import { readWslLanydIncumbent, type WslLanydIncumbent } from './wsl-lanyd-incumbent'
import { adoptUnrecordedWslLanyd } from './wsl-lanyd-instance-adoption'
import {
  admitWslLanydLaunch,
  readRestoredWslLanydRecord,
  recordWslLanydUpdateFailure,
  wslLanydDeferredUpdate,
  wslLanydDeferralFailure,
  wslLanydDeployPolicy
} from './wsl-lanyd-update-admission'
import { withOwnBuildLaunchEnv } from './wsl-lanyd-own-build-launch-env'
import { WSL_NODE_RUNTIME_DOWNLOAD_BUDGET } from '../execution/wsl-node-runtime-download-budget'

/** Until the persisted deployment record (C7) assigns one, the environment is keyed per distro. */
export { defaultWslLanydEnvironmentId }
const userDataPath = (): string => getAppEnvironment().getPath('userData')

export async function deployAndLaunchWslLanyd(
  distro: string,
  options: WslLanydDeployOptions = {}
): Promise<WslLanydLaunch> {
  const name = distro.trim()
  if (!name) {
    throw new Error('A WSL distro name is required')
  }
  const target = wslLanydHostTarget(name, options)
  const conn = options.createTransport?.(target) ?? createWslLanydHostTransport({ target })
  try {
    return await launchOverTransport(name, target, conn, options)
  } finally {
    conn.dispose?.()
  }
}

async function launchOverTransport(
  name: string,
  target: WslLanydHostTarget,
  transport: LanydHostTransport,
  options: WslLanydDeployOptions
): Promise<WslLanydLaunch> {
  const { signal } = options
  let ownBuildVersion: string | null = null
  // Set by the serving probe; readyLaunch reads the pid itself for any other version.
  let probed: { fullVersion: string; pid: number | null } | null = null
  const conn = withOwnBuildLaunchEnv(transport, () => ownBuildVersion)
  // Acquire a holder before launch or WSL can idle-stop lanyd's distro.
  const holder = options.holder ?? createWslDistroHolder({ userDataPath: userDataPath() })
  // Read GUID alongside deploy; failure leaves the record without one.
  const distroId = (options.readRegistryId ?? readWslDistroRegistryIdShared)(name).catch(() => null)
  // No starting-distro stage: the Add boots a cold distro and says so before this; holding one never boots it.
  const first = await holdWslDistroWithContext(name, target, conn, holder, options)
  const { connectState, launchIdentity } = first
  let context = first.context
  const hints = wslLanydConnectStateHints(connectState, context.activationRecord)
  const slot = managedLanydSlot(context, LANYD_MANAGED_REMOTE_PORT, signal)
  const recovery = await recoverInterruptedLanydActivation(slot, connectState ?? undefined)
  if (recovery.outcome === 'pending' || recovery.outcome === 'refused') {
    throw new Error(recovery.reason)
  }
  if (recovery.outcome === 'recovered') {
    context = { ...context, activationRecord: await readLanydActivationRecord(slot) }
  }
  // Adopt unrecorded lanyd before deploy/wake or its instance lock blocks launch.
  const adoption = await adoptUnrecordedWslLanyd(
    slot,
    context.activationRecord,
    undefined,
    hints.instanceLock(context.activationRecord)
  )
  if (adoption.outcome === 'adopted') {
    context = { ...context, activationRecord: adoption.record }
  }
  await refuseUninstalled(name, options, holder, launchIdentity, context)
  options.onStage?.('installing-server')
  const localLanydDir = await materializeLanydArtifact(context.serverTarget, {
    signal,
    trustVerificationRecord: true,
    ...(options.templateDir ? { templateDir: options.templateDir } : {})
  })
  const appVersion = getAppEnvironment().getVersion()
  const candidateVersion = readLocalFullVersion(localLanydDir)
  ownBuildVersion = candidateVersion
  const failureHost = { kind: 'wsl', id: target.id } as const
  const intent = options.intent ?? 'connect'
  const admit = (record: LanydActivationRecord, admitIntent: LanydUpdateIntent) =>
    admitWslLanydLaunch(
      {
        slot,
        record,
        candidateVersion,
        appVersion,
        host: failureHost,
        intent: admitIntent,
        moveRunning: isWslMoveUnderwayOnHost(userDataPath(), name)
      },
      name,
      readyLaunch
    )
  const admitted = await admit(context.activationRecord, intent)
  if ('outcome' in admitted) {
    return admitted
  }
  context = { ...context, activationRecord: admitted }
  const incumbentVersion = context.activationRecord.active
  // Only version changes need incumbent census; same-version connects deploy as no-ops.
  const incumbent: WslLanydIncumbent | null =
    incumbentVersion && incumbentVersion !== candidateVersion
      ? await (options.readIncumbent ?? readWslLanydIncumbent)({
          context,
          slot,
          paired: options.pairedOffer ?? null,
          candidateVersion
        })
      : null
  const deployOnce = (extra: Partial<LanydDeployOptions>) =>
    deployLanyd({
      ...slot,
      conn,
      localLanydDir,
      target: context.serverTarget,
      ...wslLanydDeployPolicy(context, appVersion, intent, options.pastLiveTerminals),
      ...(incumbent
        ? {
            census: incumbent.census,
            recountCensus: incumbent.recount,
            releaseIncumbentAdmission: incumbent.releaseAdmission
          }
        : {}),
      appVersion,
      recordedNodeRuntimeProbe: true,
      localWslHost: true,
      nodeRuntimeDownload: WSL_NODE_RUNTIME_DOWNLOAD_BUDGET,
      onInstallLockWait: options.onInstallLockWait,
      ...extra
    }).catch((error: unknown) => {
      if (!signal?.aborted) {
        recordWslLanydUpdateFailure(failureHost, incumbentVersion, {
          code: 'lanyd_update_failed',
          reason: errorMessage(error)
        })
      }
      throw error
    })
  const { deployed, woken } = await deployWslLanydWithOneFence(
    slot,
    deployOnce,
    hints.deployPreRead(context.activationRecord)
  )
  if (deployed.outcome === 'installed-not-activated') {
    await removeFailedFreshWslLanydInstall(slot, deployed)
    const failure = wslLanydDeferralFailure(deployed)
    recordWslLanydUpdateFailure(failureHost, incumbentVersion, failure)
    const restored =
      incumbentVersion && failure ? await readRestoredWslLanydRecord(slot, incumbentVersion) : null
    if (restored) {
      // After rollback proof, serve the restored incumbent on this connect too.
      const retried = await admit(restored, 'connect')
      if ('outcome' in retried) {
        return retried
      }
    }
    const deferredUpdate = await wslLanydDeferredUpdate(slot, deployed, appVersion, {
      version: incumbentVersion,
      census: incumbent?.census
    })
    // Live-terminal deferrals keep the incumbent serving until Update/Force.
    if (
      incumbentVersion &&
      incumbent?.readiness &&
      isWaitingLanydUpdateDeferral(deployed.code) &&
      // Another client may have activated since census; refuse stale incumbent assumptions.
      (await readLanydActivationRecord(slot)).active === incumbentVersion
    ) {
      const serving = {
        fullVersion: incumbentVersion,
        readiness: incumbent.readiness
      }
      await pruneSupersededLanydCandidates(slot, context.serverTarget, deployed.fullVersion)
      return { ...(await readyLaunch(serving)), deferredUpdate }
    }
    return { outcome: 'deferred', distro: name, ...deferredUpdate }
  }
  clearLanydUpdateFailedThisLaunch(failureHost)
  options.onStage?.('connecting')
  // A holder, not a let: control flow would not see the probe closure set it.
  const launch: { mode: WslLanydLaunchMode } = { mode: 'unknown' }
  const probe = async () => {
    const answer = await probeWslActiveLanyd(context, localLanydDir, deployed.fullVersion, signal)
    probed = { fullVersion: deployed.fullVersion, pid: answer.pid }
    launch.mode = answer.launch
    return answer.readiness
  }
  let notWslHost: WslHostDeferredUpdate | null = null
  let readiness: ServeReadiness
  if (deployed.outcome === 'already-active') {
    // A stopped distro ended the active slot with it; the one-fence deploy already woke it.
    await (woken ? null : wakeAlreadyActiveLanyd(slot))
    // Why once more: on a distro still booting, the lanyd the wake saw serving can exit before
    // the probe; that is a stopped slot to start, not a failed connect.
    readiness = await probe().catch(async (error: unknown) => {
      if (!(error instanceof LanydActiveReadinessError) || error.verdict !== 'exited') {
        throw error
      }
      // A `wsl --shutdown` during a no-boot connect must not be undone by this second wake.
      if (options.requireRunning && !(await options.requireRunning())) {
        throw new WslDistroNotRunningError(name)
      }
      await wakeAlreadyActiveLanyd(slot)
      return probe()
    })
    // Started without the WSL host marker (#43632): restart it as one when no terminal or chat runs.
    if (launch.mode === 'other') {
      const relaunch = await relaunchAsWslHost({
        environmentId: target.id,
        context,
        slot,
        fullVersion: deployed.fullVersion,
        paired: options.pairedOffer ?? null,
        moveRunning: isWslMoveUnderwayOnHost(userDataPath(), name),
        readIncumbent: options.readIncumbent,
        reprobe: async () => ({ readiness: await probe(), launch: launch.mode })
      })
      if (!relaunch.ready) {
        return { outcome: 'deferred', distro: name, ...relaunch.deferredUpdate }
      }
      readiness = relaunch.readiness ?? readiness
      notWslHost = relaunch.deferredUpdate
    }
  } else {
    readiness = await probe()
  }
  await pruneWslLanydVersionsUntilClean(target.id, {
    slot,
    serverTarget: context.serverTarget,
    activeVersion: deployed.fullVersion,
    readiness
  })
  const ready = await readyLaunch({ fullVersion: deployed.fullVersion, readiness })
  return notWslHost ? { ...ready, deferredUpdate: notWslHost } : ready

  async function readyLaunch(serving: {
    fullVersion: string
    readiness: ServeReadiness
  }): Promise<Extract<WslLanydLaunch, { outcome: 'ready' }>> {
    // The serving probe already read it; an admission that serves an incumbent did not.
    const pid =
      probed?.fullVersion === serving.fullVersion
        ? probed.pid
        : await readWslLanydPid(context, serving.fullVersion, signal)
    return {
      outcome: 'ready',
      distro: name,
      distroId: await distroId,
      port: lanydBoundPort(serving.readiness) ?? LANYD_MANAGED_REMOTE_PORT,
      fullVersion: serving.fullVersion,
      pid,
      readiness: serving.readiness,
      ...launchIdentity,
      ...(adoption.outcome === 'adopted'
        ? { adoptedInstance: { version: adoption.version, pid: adoption.pid } }
        : {})
    }
  }
}
