import type { ServeReadiness } from '../../server/serve-readiness'
import type { LanyRuntimeRpcServer } from '../../runtime/rpc/server/runtime-rpc'
import { buildServePairingReadiness } from '../../server/serve-pairing-readiness'
import type { LanydHealth } from '../diagnostics/lanyd-health'
import type { LanydOptions } from './lanyd-start-contract'

export async function buildLanydServeReadiness(input: {
  options: LanydOptions
  runtimeId: string
  rpc: Pick<LanyRuntimeRpcServer, 'getWebSocketEndpoint' | 'createPairingOffer'>
  collectHealth: () => Promise<LanydHealth>
}): Promise<ServeReadiness> {
  return {
    runtimeId: input.runtimeId,
    ...(await buildServePairingReadiness(input.options, input.rpc)),
    // WSL CLI reconciliation runs only in desktop launch, so no repair is pending here.
    managedWslCliReconciliation: 'settled',
    // Deployers inspect readiness health to reject hosts whose terminal daemon is unavailable.
    health: await input.collectHealth()
  }
}
