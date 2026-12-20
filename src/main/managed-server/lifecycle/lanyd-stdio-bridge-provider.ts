// Lost channels drop their sockets but keep the listener; tunnel reconnect logic owns recovery.
import { LanydStdioBridgeUnavailableError } from '../../lanyd/diagnostics/lanyd-host-unavailable'
import type { LanydHostTransport } from '../install/lanyd-host-transport'
import {
  checkLanydStdioBridge,
  openLanydStdioBridgeChannel,
  resolveLanydStdioBridge,
  type LanydStdioBridge
} from './lanyd-stdio-bridge'
import { listenLanydStdioBridge } from './lanyd-stdio-bridge-listener'

import type { RemoteCommandChannel } from '../install/remote-install-transport'
import type { SshConnection } from '../../ssh/connection/ssh-connection'
import type {
  PortForwardStartOptions,
  SshPortForwardProvider,
  StartedPortForward
} from '../../ssh/port-forwarding/ssh-port-forward-provider'

export type LanydStdioBridgeDependencies = {
  resolveBridge: (conn: LanydHostTransport, port: number) => Promise<LanydStdioBridge>
  checkBridge: (conn: LanydHostTransport, bridge: LanydStdioBridge) => Promise<unknown>
  openChannel: (conn: LanydHostTransport, bridge: LanydStdioBridge) => Promise<RemoteCommandChannel>
}

export const LANYD_STDIO_BRIDGE_DEPENDENCIES: LanydStdioBridgeDependencies = {
  resolveBridge: resolveLanydStdioBridge,
  checkBridge: checkLanydStdioBridge,
  openChannel: openLanydStdioBridgeChannel
}

export class LanydStdioBridgePortForwardProvider implements SshPortForwardProvider {
  constructor(
    private readonly dependencies: LanydStdioBridgeDependencies = LANYD_STDIO_BRIDGE_DEPENDENCIES
  ) {}

  canHandle(conn: SshConnection): boolean {
    return conn.getClient() !== null || conn.usesSystemSshTransport()
  }

  start(conn: SshConnection, options: PortForwardStartOptions): Promise<StartedPortForward> {
    return startLanydStdioBridge(conn, options, this.dependencies)
  }
}

export async function startLanydStdioBridge(
  host: LanydHostTransport,
  options: PortForwardStartOptions,
  deps: LanydStdioBridgeDependencies,
  maxChannels?: number
): Promise<StartedPortForward> {
  let bridge: Promise<LanydStdioBridge> | null = null
  // Retry failed bridge resolution on the next socket.
  const resolveBridge = (): Promise<LanydStdioBridge> => {
    bridge ??= deps.resolveBridge(host, options.remotePort).catch((error: unknown) => {
      bridge = null
      throw error
    })
    return bridge
  }
  try {
    await deps.checkBridge(host, await resolveBridge())
  } catch (error) {
    if (error instanceof LanydStdioBridgeUnavailableError) {
      throw error
    }
    // Lost contact does not prove bridge absence; let new sockets resolve it again.
    console.warn('[ssh] Lany Agent stdio bridge check was unverifiable:', error)
  }
  return listenLanydStdioBridge(
    options,
    async () => {
      const resolved = await resolveBridge()
      return { channel: await deps.openChannel(host, resolved), mode: resolved.mode }
    },
    maxChannels
  )
}
