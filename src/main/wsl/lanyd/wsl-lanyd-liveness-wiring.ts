/** C7 supplies visible demand; these production probes serve the WSL liveness supervisor. */
import {
  probeThenWatchWslOrcadBridges,
  type WslOrcadBridgeActivity
} from './wsl-lanyd-bridge-activity'
import { pairedRuntimeConnectionFromOffer } from '../../../shared/remote-runtime/pairing/paired-runtime-connection'
import { parsePairingCode } from '../../../shared/remote-runtime/pairing/pairing'
import {
  type OrcadTerminalCensus,
  UNVERIFIABLE_ORCAD_TERMINAL_CENSUS
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import { requestOrcadTerminalCensus } from '../../managed-server/lifecycle/lanyd-terminal-census-client'
import { subscribeSystemPowerLifecycle } from '../../power/system-power-lifecycle'
import {
  deferUntilWslDistroRunning,
  readSettledConfirmedRunningWslDistros
} from '../discovery/wsl-background-distro-gate'
import { readWslOrcadLivenessRunning } from './wsl-lanyd-liveness-running-read'
import type { WslDistroHolder } from '../discovery/wsl-distro-holder-types'
import { readWslGuestIdentity } from '../execution/wsl-guest-process-identity'
import type { WslOrcadConnection } from './wsl-lanyd-connection-types'
import type { WslOrcadConnectionManager } from './wsl-lanyd-connection'
import { defaultWslOrcadEnvironmentId } from './wsl-lanyd-deploy'
import { requireConfirmedRunning } from './wsl-lanyd-connection-errors'
import { WslOrcadLivenessSupervisor } from './wsl-lanyd-liveness-supervisor'
import { withStopFencedWslLivenessTransport } from './wsl-lanyd-liveness-transport'
import { openWslOrcadWatch, unverifiableWslOrcadWatch } from './wsl-lanyd-watch'
import { isWslHostIdleStopped } from '../host-lifecycle/wsl-host-idle-stop'

function targetFor(distro: string, environmentId = defaultWslOrcadEnvironmentId(distro)) {
  return { kind: 'wsl' as const, id: environmentId, distro, label: distro }
}

/** Every session counts (activation time 0): liveness asks how many survived, not how new. */
function collectWslOrcadCensus(connection: WslOrcadConnection): Promise<OrcadTerminalCensus> {
  const offer = parsePairingCode(connection.pairingOffer)
  return offer
    ? requestOrcadTerminalCensus(pairedRuntimeConnectionFromOffer(offer), 0)
    : Promise.resolve(UNVERIFIABLE_ORCAD_TERMINAL_CENSUS)
}

export function createWslOrcadLivenessSupervisor(options: {
  manager: WslOrcadConnectionManager
  bridgeActivity: WslOrcadBridgeActivity
  holder: WslDistroHolder
  hasUserVisibleWork: (distro: string) => boolean | Promise<boolean>
}): WslOrcadLivenessSupervisor {
  return new WslOrcadLivenessSupervisor({
    manager: options.manager,
    readRunning: readWslOrcadLivenessRunning,
    readIdentity: (distro, orcadPid) =>
      withStopFencedWslLivenessTransport(
        targetFor(distro),
        (transport) => readWslGuestIdentity(transport, orcadPid),
        () => null
      ),
    openWatch: (connection) =>
      probeThenWatchWslOrcadBridges(
        () =>
          withStopFencedWslLivenessTransport(
            targetFor(connection.distro, connection.environmentId),
            (transport) => openWslOrcadWatch(transport, connection.remotePort),
            unverifiableWslOrcadWatch
          ),
        options.bridgeActivity,
        connection.environmentId
      ),
    collectCensus: collectWslOrcadCensus,
    hasUserVisibleWork: options.hasUserVisibleWork,
    // Registered hosts use the default id; the idle-stop close lands before the exit's settle ends.
    wasIdleStopped: (distro) => isWslHostIdleStopped(defaultWslOrcadEnvironmentId(distro)),
    deferUntilRunning: deferUntilWslDistroRunning,
    requireRunning: async (distro) =>
      requireConfirmedRunning(await readSettledConfirmedRunningWslDistros(distro), distro),
    // Liveness is background work: the holder may re-spawn only into a distro that runs (E9).
    ensureHolder: (distro) =>
      options.holder.ensureHeld(distro, {
        requireRunning: async () =>
          requireConfirmedRunning(await readSettledConfirmedRunningWslDistros(distro), distro)
      }),
    subscribePower: subscribeSystemPowerLifecycle
  })
}
