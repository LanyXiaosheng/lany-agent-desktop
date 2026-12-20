import { evaluateLanydActivation, type LanydActivationVerdict } from './lanyd-activation-gate'
import { lanydActivationTransactionRoot } from './lanyd-activation-transaction'
import type { LanydReadinessParse } from '../install/lanyd-remote-launch'
import {
  launchLanydAndAwaitReadiness,
  type LanydLaunchOwnership,
  type LanydRemoteExecTarget
} from '../install/lanyd-remote-runtime-control'
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'

type CandidateLaunchTarget = Parameters<typeof launchLanydAndAwaitReadiness>[0] &
  LanydRemoteExecTarget & {
    remoteHome: string
    nodePath: string
    userDataDir: string
    bindHost: string
    port: number
  }

/** Rethrow unconfirmed SSH cleanup: it provides no candidate evidence and must never mean rejection. */
export async function launchAndJudgeLanydSlot(
  options: CandidateLaunchTarget,
  slot: { remoteInstallDir: string; fullVersion: string; buildHash: string }
): Promise<{
  verdict: LanydActivationVerdict
  launchError: unknown
  launchOwnership: LanydLaunchOwnership
  launchSpawnedPid: number | null
}> {
  let parsed: LanydReadinessParse | null = null
  let launchError: unknown
  let launchOwnership: LanydLaunchOwnership = 'blocked'
  let launchSpawnedPid: number | null = null
  try {
    const result = await launchLanydAndAwaitReadiness(
      {
        ...options,
        onLaunchOwnership: (ownership, spawnedPid) => {
          launchOwnership = ownership
          launchSpawnedPid = spawnedPid ?? null
        }
      },
      {
        remoteInstallDir: slot.remoteInstallDir,
        nodePath: options.nodePath,
        fullVersion: slot.fullVersion,
        userDataDir: options.userDataDir,
        bindHost: options.bindHost,
        port: options.port,
        activationRoot: lanydActivationTransactionRoot(options.host, options.remoteHome)
      }
    )
    parsed = result
    if (result.reusedIncumbent === true) {
      launchOwnership = 'reused'
      launchSpawnedPid = null
    }
  } catch (error) {
    if (isUnconfirmedSshCommandTermination(error)) {
      throw error
    }
    launchError = error
  }
  const verdict = evaluateLanydActivation(parsed?.state === 'ready' ? parsed.readiness : null, {
    buildHash: slot.buildHash,
    fullVersion: slot.fullVersion
  })
  return { verdict, launchError, launchOwnership, launchSpawnedPid }
}
