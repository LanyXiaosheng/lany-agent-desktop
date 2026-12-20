import { resolveEnvironment } from '../../../shared/remote-runtime/host-store/runtime-environment-store'
import type { LanydManagedServing } from './lanyd-managed-serving'
import { verifyManagedTunnelServing } from './lanyd-managed-tunnel'

/** Return unverifiable on failures rather than throwing. */
export function verifyLanydManagedServing(
  userDataPath: string,
  selector: string
): Promise<LanydManagedServing> {
  return Promise.resolve()
    .then(async () => verifyManagedTunnelServing(await resolveEnvironment(userDataPath, selector)))
    .catch((error: unknown) => ({ state: 'unverifiable', detail: String(error) }))
}
