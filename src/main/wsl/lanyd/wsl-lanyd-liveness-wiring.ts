/** C7 supplies visible demand; these production probes serve the WSL liveness supervisor. */
import {
  probeThenWatchWslLanydBridges,
  type WslLanydBridgeActivity
} from './wsl-lanyd-bridge-activity'
import { pairedRuntimeConnectionFromOffer } from '../../../shared/remote-runtime/pairing/paired-runtime-connection'
import { parsePairingCode } from '../../../shared/remote-runtime/pairing/pairing'
import {
  type LanydTerminalCensus,
  UNVERIFIABLE_LANYD_TERMINAL_CENSUS
} from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import { requestLanydTerminalCensus } from '../../managed-server/lifecycle/lanyd-terminal-census-client'
import { subscribeSystemPowerLifecycle } from '../../power/system-power-lifecycle'
import {
  deferUntilWslDistroRunning,
  readSettledConfirmedRunningWslDistros
} from '../discovery/wsl-background-distro-gate'
import { readWslLanydLivenessRunning } from './wsl-lanyd-liveness-running-read'
import type { WslDistroHolder } from '../discovery/wsl-distro-holder-types'
import { readWslGuestIdentity } from '../execution/wsl-guest-process-identity'
import type { WslLanydConnection } from './wsl-lanyd-connection-types'
import type { WslLanydConnectionManager } from './wsl-lanyd-connection'
import { defaultWslLanydEnvironmentId } from './wsl-lanyd-deploy'
import { requireConfirmedRunning } from './wsl-lanyd-connection-errors'
import { WslLanydLivenessSupervisor } from './wsl-lanyd-liveness-supervisor'
import { withStopFencedWslLivenessTransport } from './wsl-lanyd-liveness-transport'
import { openWslLanydWatch, unverifiableWslLanydWatch } from './wsl-lanyd-watch'
import { isWslHostIdleStopped } from '../host-lifecycle/wsl-host-idle-stop'

function targetFor(distro: string, environmentId = defaultWslLanydEnvironmentId(distro)) {
  return { kind: 'wsl' as const, id: environmentId, distro, label: distro }
}

/** Every session counts (activation time 0): liveness asks how many survived, not how new. */
function collectWslLanydCensus(connection: WslLanydConnection): Promise<LanydTerminalCensus> {
  const offer = parsePairingCode(connection.pairingOffer)
  return offer
    ? requestLanydTerminalCensus(pairedRuntimeConnectionFromOffer(offer), 0)
    : Promise.resolve(UNVERIFIABLE_LANYD_TERMINAL_CENSUS)
}

export function createWslLanydLivenessSupervisor(options: {
  manager: WslLanydConnectionManager
  bridgeActivity: WslLanydBridgeActivity
  holder: WslDistroHolder
  hasUserVisibleWork: (distro: string) => boolean | Promise<boolean>
}): WslLanydLivenessSupervisor {
  return new WslLanydLivenessSupervisor({
    manager: options.manager,
    readRunning: readWslLanydLivenessRunning,
    readIdentity: (distro, lanydPid) =>
      withStopFencedWslLivenessTransport(
        targetFor(distro),
        (transport) => readWslGuestIdentity(transport, lanydPid),
        () => null
      ),
    openWatch: (connection) =>
      probeThenWatchWslLanydBridges(
        () =>
          withStopFencedWslLivenessTransport(
            targetFor(connection.distro, connection.environmentId),
            (transport) => openWslLanydWatch(transport, connection.remotePort),
            unverifiableWslLanydWatch
          ),
        options.bridgeActivity,
        connection.environmentId
      ),
    collectCensus: collectWslLanydCensus,
    hasUserVisibleWork: options.hasUserVisibleWork,
    // Registered hosts use the default id; the idle-stop close lands before the exit's settle ends.
    wasIdleStopped: (distro) => isWslHostIdleStopped(defaultWslLanydEnvironmentId(distro)),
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
