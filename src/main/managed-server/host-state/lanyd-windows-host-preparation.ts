// Stage pinned Node and a content-addressed host script so Windows operations share verified bytes without replacing running clients' code.
import { join } from 'node:path'
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import type { NodeRuntimeTarget } from '../../../shared/node-runtime/node-runtime-pin'
import { ensureRemoteLanydNodeRuntime } from '../install/lanyd-remote-node-runtime'
import {
  installLanydWindowsHostScript,
  lanydRemoteBaseDir
} from '../install/lanyd-remote-windows-node'
import { materializeNodeRuntimeArchive } from '../../node-runtime/pinned-runtime-materializer'
import type { LanydHostTransport } from '../install/lanyd-host-transport'
import { joinRemotePath, type RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'

export async function prepareWindowsLanydHost(options: {
  conn: LanydHostTransport
  host: RemoteHostPlatform
  remoteHome: string
  serverTarget: NodeRuntimeTarget
  signal?: AbortSignal
}): Promise<void> {
  const baseDir = lanydRemoteBaseDir(options.host, options.remoteHome)
  await ensureRemoteLanydNodeRuntime({
    conn: options.conn,
    host: options.host,
    // The runtime store is a sibling of slots; only this synthetic slot's parent is used.
    slotDir: joinRemotePath(options.host, baseDir, 'lanyd-host'),
    target: options.serverTarget,
    archivePath: () =>
      materializeNodeRuntimeArchive(
        options.serverTarget,
        join(getAppEnvironment().getPath('userData'), 'lanyd-artifacts'),
        { signal: options.signal }
      ),
    signal: options.signal
  })
  await installLanydWindowsHostScript(options, baseDir)
}
