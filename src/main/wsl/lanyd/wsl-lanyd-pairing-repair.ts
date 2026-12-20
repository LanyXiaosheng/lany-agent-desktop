/** Use the managed SSH repair gate for refused WSL enrollment: serialize, cap attempts and require the pinned host key. Read new offers inside the local distro. */
import { resolveEnvironment } from '../../../shared/remote-runtime/host-store/runtime-environment-store'
import {
  findWslHostDeployment,
  refreshWslHostPairing
} from '../../../shared/remote-runtime/host-store/runtime-environment-wsl-host-store'
import type { KnownRuntimeEnvironment } from '../../../shared/remote-runtime/host-catalog/runtime-environments'
import { readActiveManagedLanydReadiness } from '../../managed-server/lifecycle/lanyd-managed-bound-port'
import {
  ManagedLanydPairingRepairs,
  type ManagedLanydPairingRepairDeps
} from '../../managed-server/lifecycle/lanyd-managed-pairing-repair'

import { LanydManagedPairingRepairFailedError } from '../../managed-server/lifecycle/lanyd-managed-pairing-repair-failure'
import { notifyManagedLanydPairingRepaired } from '../../managed-server/lifecycle/lanyd-managed-pairing-repaired-listener'
import type { WslLanydHostTarget } from './wsl-lanyd-host-target'
import { type WslLanydHostTransport, createWslLanydHostTransport } from './wsl-lanyd-host-transport'
import type { WslLanydPairingRecovery } from './wsl-lanyd-pairing-identity'

type WslLanydHostAccess = { target: WslLanydHostTarget; connection: WslLanydHostTransport }

export function liveWslLanydPairingRepairDeps(
  userDataPath: string
): ManagedLanydPairingRepairDeps<WslLanydHostAccess> {
  const record = async (environmentId: string) => {
    const found = await findWslHostDeployment(userDataPath, environmentId)
    if (!found) {
      throw new LanydManagedPairingRepairFailedError('this server is not a WSL host')
    }
    return found
  }
  return {
    resolve: async (environmentId) => await resolveEnvironment(userDataPath, environmentId),
    connect: async (environment: KnownRuntimeEnvironment) => {
      const target: WslLanydHostTarget = {
        kind: 'wsl',
        id: environment.id,
        distro: (await record(environment.id)).distro,
        label: environment.name
      }
      return { target, connection: createWslLanydHostTransport({ target }) }
    },
    readReadiness: async (access) => {
      try {
        return await readActiveManagedLanydReadiness(access)
      } finally {
        access.connection.dispose()
      }
    },
    ports: async (environment) => {
      const found = await findWslHostDeployment(userDataPath, environment.id)
      return found ? { localPort: found.localPort, remotePort: found.remotePort } : null
    },
    refresh: async (environmentId, pairingCode) => {
      const { localPort, remotePort } = await record(environmentId)
      return (
        await refreshWslHostPairing(userDataPath, environmentId, {
          pairingCode,
          localPort,
          remotePort
        })
      ).environment
    },
    repaired: notifyManagedLanydPairingRepaired,
    now: Date.now
  }
}

/** One gate per desktop, so the cap and a standing failure hold across every WSL connect. */
export function createWslLanydPairingRecovery(
  userDataPath: string,
  deps: ManagedLanydPairingRepairDeps<WslLanydHostAccess> = liveWslLanydPairingRepairDeps(
    userDataPath
  )
): Omit<WslLanydPairingRecovery, 'environmentId'> {
  return { repairs: new ManagedLanydPairingRepairs(deps), resolve: deps.resolve }
}
