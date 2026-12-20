import type { WslHostDeferredUpdate } from '../../../shared/remote-runtime/wsl-hosts/wsl-host-types'
import type { PairingOffer } from '../../../shared/remote-runtime/pairing/mobile-relay-pairing-offer'
import type { LanydTunnelIdentity } from '../../managed-server/lifecycle/lanyd-managed-tunnel-identity'
import type { ServeReadiness } from '../../server/serve-readiness'
import type { LanydHostTransport } from '../../managed-server/install/lanyd-host-transport'
import type { StartedPortForward } from '../../ssh/port-forwarding/ssh-port-forward-provider'
import type { WslDistroHolder } from '../discovery/wsl-distro-holder-types'
import type { WslLanydConnectionStatus } from './wsl-lanyd-connection-status'
import type { WslLanydDeployOptions, WslLanydLaunch } from './wsl-lanyd-launch-contract'
import type { WslLanydHostTarget } from './wsl-lanyd-host-target'
import type { WslLanydPairingRecovery } from './wsl-lanyd-pairing-identity'
import type { WslLanydStdioBridgeOptions } from './wsl-lanyd-stdio-bridge'

/** One open bridge to a distro's lanyd, as the connection manager publishes it. */
export type WslLanydConnection = {
  distro: string
  environmentId: string
  /** The loopback port on this machine the pairing offer points at. */
  localPort: number
  /** lanyd's port inside the distro. */
  remotePort: number
  fullVersion: string
  /** lanyd's pid inside the distro, from its pid file; null when unreadable. */
  pid: number | null
  /** The Linux account lanyd runs as; null when the launch couldn't read it. */
  linuxUser: string | null
  /** The distro's default account when it differs from `linuxUser`. */
  defaultLinuxUser: string | null
  /** lanyd's pairing code, with its endpoint rewritten to `ws://127.0.0.1:<localPort>`. */
  pairingOffer: string
  /** An app update the incumbent `fullVersion` is waiting to take (live terminals). */
  deferredUpdate: WslHostDeferredUpdate | null
  close(): Promise<void>
}

export type WslLanydConnectionDependencies = {
  holder?: WslDistroHolder
  getPairingOffer?: (environmentId: string) => PairingOffer | null | Promise<PairingOffer | null>
  /** The bridge port the host's record saved: rebinding it keeps the pairing across app restarts. */
  recordedLocalPort?: (environmentId: string) => number | null | Promise<number | null>
  deployAndLaunch?: (distro: string, options: WslLanydDeployOptions) => Promise<WslLanydLaunch>
  createTransport?: (target: WslLanydHostTarget) => LanydHostTransport
  listen?: (
    transport: LanydHostTransport,
    options: WslLanydStdioBridgeOptions
  ) => Promise<StartedPortForward>
  verifyIdentity?: (pairingOffer: string, readiness: ServeReadiness) => Promise<LanydTunnelIdentity>
  /** Re-pairs a refused enrolled token; without it a refusal fails the connect. */
  pairingRecovery?: Omit<WslLanydPairingRecovery, 'environmentId'>
  /** A connection (re)opened, its offer changed, or its status moved; null once it closed. */
  onChange?: (
    distro: string,
    connection: WslLanydConnection | null,
    status: WslLanydConnectionStatus
  ) => void
}
