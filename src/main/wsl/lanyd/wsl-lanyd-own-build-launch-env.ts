import { hostMallocTunablesLaunchEnv } from '../../memory/host-malloc-tunables'
import type { LanydHostTransport } from '../../managed-server/install/lanyd-host-transport'

/** An older slot would leak GLIBC_TUNABLES to user shells, so only this build's own slot gets it. */
export function withOwnBuildLaunchEnv<T extends LanydHostTransport>(
  conn: T,
  ownBuildVersion: () => string | null
): T {
  const lanydLaunchEnv: LanydHostTransport['lanydLaunchEnv'] = async (launch) => [
    ...((await conn.lanydLaunchEnv?.(launch)) ?? []),
    ...(launch.fullVersion === ownBuildVersion() ? hostMallocTunablesLaunchEnv() : [])
  ]
  // Delegate rather than spread so prototype methods survive; #private fields would still need explicit forwarding.
  return Object.create(conn, { lanydLaunchEnv: { value: lanydLaunchEnv } })
}
