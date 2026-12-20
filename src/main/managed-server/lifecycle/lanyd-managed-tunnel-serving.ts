// Reread readiness after unanswered tunnels: another desktop may have restarted lanyd on a new port.
import type { KnownRuntimeEnvironment } from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import type { LanydManagedServing } from './lanyd-managed-serving'
import type { LanydManagedServingCheck } from './lanyd-managed-tunnel-resume'
import type { ActiveLanydTunnel } from './lanyd-managed-tunnel-active'
import type { SshPortForwardManager } from '../../ssh/port-forwarding/ssh-port-forward'
import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import type { LanydManagedTunnelTargeting } from './lanyd-managed-tunnel-target'

export type LanydTunnelServing = LanydManagedServing & { rebind?: true }

export async function checkManagedTunnelServing(input: {
  environment: KnownRuntimeEnvironment
  active: Map<string, ActiveLanydTunnel>
  getTarget: (targetId: string) => SshTarget | null | undefined
  forwards: Pick<SshPortForwardManager, 'removeForwardAndWait'>
  ensureServing: LanydManagedServingCheck | undefined
  readPublishedPort?: LanydManagedTunnelTargeting['readPublishedPort']
}): Promise<LanydTunnelServing> {
  const { environment, active: tunnels } = input
  const active = tunnels.get(environment.id)
  const target = active && input.getTarget(active.targetId)
  if (!active || !target || !input.ensureServing) {
    return {
      state: 'unverifiable',
      detail: 'The tunnel to this host’s Lany Agent server is not up.'
    }
  }
  const serving = await input.ensureServing({
    environment,
    target,
    connection: active.connection,
    remotePort: active.remotePort
  })
  const boundPort =
    serving.state === 'started'
      ? serving.boundPort
      : serving.state === 'unverifiable'
        ? ((await input.readPublishedPort?.({
            environment,
            target,
            connection: active.connection
          })) ?? null)
        : null
  if (boundPort === null || boundPort === active.remotePort) {
    return serving
  }
  if (tunnels.get(environment.id) === active) {
    tunnels.delete(environment.id)
  }
  await input.forwards.removeForwardAndWait(active.forwardId)
  return { ...serving, rebind: true }
}
