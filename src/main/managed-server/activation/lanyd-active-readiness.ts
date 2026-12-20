import { evaluateLanydActivation, type LanydActivationExpectation } from './lanyd-activation-gate'
import {
  lanydLivenessProbeCommand,
  parseLanydLiveness,
  type LanydLaunchSpec,
  type LanydReadinessParse
} from '../install/lanyd-remote-launch'
import {
  execLanydRemote,
  launchLanydAndAwaitReadiness,
  type LanydRemoteExecTarget
} from '../install/lanyd-remote-runtime-control'
import {
  parseLanydReadinessWaitOutput,
  readLanydReadinessNowCommand
} from '../install/lanyd-remote-readiness-wait'
import type { ServeReadiness } from '../../server/serve-readiness'
import { withLanydLogTail } from '../install/lanyd-remote-log-tail'
import type { RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'

type LanydReadinessFailureVerdict = 'exited' | 'unverifiable' | 'rejected'

export class LanydActiveReadinessError extends Error {
  constructor(
    readonly verdict: LanydReadinessFailureVerdict,
    message: string
  ) {
    super(message)
    this.name = 'LanydActiveReadinessError'
  }
}

/** A launched lanyd that did not publish acceptable readiness; inspection failures stay the base error. */
export class LanydLaunchReadinessError extends LanydActiveReadinessError {
  constructor(
    verdict: LanydReadinessFailureVerdict,
    message: string,
    /** A setup deferral code, when the host proved why the launch failed. */
    readonly code?: string
  ) {
    super(verdict, message)
    this.name = 'LanydLaunchReadinessError'
  }
}

function gatedReadiness(
  parsed: LanydReadinessParse,
  expectation: LanydActivationExpectation,
  label: string
): ServeReadiness {
  const readiness = parsed.state === 'ready' ? parsed.readiness : null
  const verdict = evaluateLanydActivation(readiness, expectation)
  if (verdict.decision === 'reject') {
    throw new LanydActiveReadinessError(
      'rejected',
      `${label} failed its readiness check: ${verdict.reason}`
    )
  }
  if (!readiness) {
    throw new LanydActiveReadinessError(
      'rejected',
      `${label} passed activation without a readiness payload.`
    )
  }
  const coverage = lanydDaemonCoverageRefusal(readiness)
  if (coverage) {
    throw new LanydActiveReadinessError('rejected', `${label} ${coverage}`)
  }
  return readiness
}

/** Require PTY self-test coverage, or handshake on platforms that cannot spawn-probe. Older slots without coverage metadata retain the identity-only gate. */
function lanydDaemonCoverageRefusal(readiness: ServeReadiness): string | null {
  const health = readiness.health
  const coverage = health?.terminalDaemon?.selfTest?.coverage
  if (!health || coverage === undefined || coverage === 'pty-spawn') {
    return null
  }
  if (coverage === 'handshake' && health.platform === 'win32') {
    return null
  }
  return (
    `reported terminal-daemon coverage '${String(coverage)}', which does not prove a PTY can ` +
    `be created on ${health.platform}.`
  )
}

export async function probeActiveLanydReadiness(
  target: LanydRemoteExecTarget & { remoteInstallDir: string },
  expectation: LanydActivationExpectation
): Promise<ServeReadiness> {
  assertActiveLanydLive(
    await execLanydRemote(target, lanydLivenessProbeCommand(target.host, target.remoteInstallDir)),
    expectation
  )
  return activeLanydReadinessFromOutput(
    target.host,
    await execLanydRemote(
      target,
      readLanydReadinessNowCommand(target.host, target.remoteInstallDir)
    ),
    expectation
  )
}

/** Throws unless the liveness probe's answer proves the active slot's process is running. */
export function assertActiveLanydLive(
  livenessOutput: string,
  expectation: LanydActivationExpectation
): void {
  const liveness = parseLanydLiveness(livenessOutput)
  if (liveness === 'DEAD') {
    throw new LanydActiveReadinessError(
      'exited',
      `lanyd ${expectation.fullVersion} is recorded active but its process has exited.`
    )
  }
  if (liveness === 'NEVER_LAUNCHED') {
    throw new LanydActiveReadinessError(
      'exited',
      `lanyd ${expectation.fullVersion} is recorded active but was never started from its install directory.`
    )
  }
  if (liveness !== 'LIVE') {
    throw new LanydActiveReadinessError(
      'unverifiable',
      `lanyd ${expectation.fullVersion} process state is unverifiable.`
    )
  }
}

export function activeLanydReadinessFromOutput(
  host: RemoteHostPlatform,
  readinessOutput: string,
  expectation: LanydActivationExpectation
): ServeReadiness {
  return gatedReadiness(
    parseLanydReadinessWaitOutput(host, readinessOutput),
    expectation,
    'The active lanyd'
  )
}

/** Accept recovery/rollback launches only when they prove the expected build. */
export async function launchLanydSlotAndAwaitReadiness(
  target: LanydRemoteExecTarget & {
    readinessTimeoutMs?: number
    sleep?: (ms: number) => Promise<void>
  },
  spec: LanydLaunchSpec,
  expectation: LanydActivationExpectation
): Promise<ServeReadiness> {
  const parsed = await launchLanydAndAwaitReadiness(target, spec)
  try {
    return gatedReadiness(parsed, expectation, `lanyd ${spec.fullVersion}`)
  } catch (error) {
    if (!(error instanceof LanydActiveReadinessError)) {
      throw error
    }
    const message = await withLanydLogTail(target, spec.remoteInstallDir, error.message)
    throw new LanydLaunchReadinessError(error.verdict, message)
  }
}
