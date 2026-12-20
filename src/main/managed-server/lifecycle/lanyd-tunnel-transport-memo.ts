export type LanydTunnelTransport = 'tcp_forward' | 'stdio_bridge'

const transports = new Map<string, LanydTunnelTransport>()

export function rememberLanydTunnelTransport(
  targetId: string,
  transport: LanydTunnelTransport
): void {
  transports.set(targetId, transport)
}

export function knownLanydTunnelTransport(targetId: string): LanydTunnelTransport | null {
  return transports.get(targetId) ?? null
}
