import { LanyRuntimeRpcServer } from '../../runtime/rpc/server/runtime-rpc'
import type { LanyRuntimeService } from '../../runtime/lany-runtime'
import type { LanydOptions } from '../serve-startup/lanyd-start-contract'
import { lanydCandidateUncommitted } from '../host-lifecycle/lanyd-supervisor-channel'
import { resolveLanydWebClientRoot } from '../serve-startup/lanyd-command-arguments'
import {
  clearDesktopRuntimeFallbackPort,
  lanydWsPortOptions
} from '../serve-startup/lanyd-ws-port-policy'

export function createLanydRuntimeRpcServer(
  runtime: LanyRuntimeService,
  userDataPath: string,
  options: LanydOptions,
  bindHost: string,
  onRemoteRuntimeClientReady?: () => void
): LanyRuntimeRpcServer {
  clearDesktopRuntimeFallbackPort(userDataPath)
  return new LanyRuntimeRpcServer({
    runtime,
    userDataPath,
    enableWebSocket: true,
    fenceUntilCommitted: lanydCandidateUncommitted(),
    // Pin operator exposure across restarts; pairing must not silently widen a loopback bind.
    pinnedBindHost: bindHost,
    onRemoteRuntimeClientReady: onRemoteRuntimeClientReady && {
      notify: onRemoteRuntimeClientReady,
      includeForwardedPairings: Boolean(options.pairingAddress)
    },
    serveNetworkSources: {
      allowPublic: options.allowPublic === true,
      refusePublic: options.refusePublic === true,
      pairingAddress: options.pairingAddress ?? null
    },
    webClientRoot: resolveLanydWebClientRoot(options.webClientRoot),
    ...lanydWsPortOptions(options.port)
  })
}
