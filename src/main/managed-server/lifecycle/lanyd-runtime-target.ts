import type { NodeRuntimeTarget } from '../../../shared/node-runtime/node-runtime-pin'
import { resolveLanydDeploymentTargetFacts } from '../install/lanyd-deployment-target'
import { LanydHostUnsupportedError } from '../../lanyd/diagnostics/lanyd-host-unavailable'
import type { LanydHostTransport } from '../install/lanyd-host-transport'
import { pinnedRuntimeTargetForHost } from '../install/pinned-runtime-host-target'
import type { RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'

/** Lets a caller that knows the host kind add its own fix; the message is the one SSH shows. */
export class LanydHostGlibcUnsupportedError extends LanydHostUnsupportedError {
  constructor(target: string, glibc: string) {
    super(`No Lany Agent runtime supports ${target} with glibc ${glibc}.`)
  }
}

export async function resolveLanydRuntimeTarget(options: {
  conn: LanydHostTransport
  host: RemoteHostPlatform
  signal?: AbortSignal
  exec?: (command: string) => Promise<string>
}): Promise<NodeRuntimeTarget> {
  const facts = await resolveLanydDeploymentTargetFacts(options)
  const target = pinnedRuntimeTargetForHost(facts)
  if (!target) {
    const glibc = facts.glibc ? `${facts.glibc.major}.${facts.glibc.minor}` : 'unknown'
    throw new LanydHostGlibcUnsupportedError(facts.target, glibc)
  }
  return target
}
