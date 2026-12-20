import type { NodeRuntimeTarget } from '../../../shared/node-runtime/node-runtime-pin'
import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import type { LanydActivationRecord } from '../activation/lanyd-activation-record'
import { readLanydActivationRecord } from '../activation/lanyd-activation-record-store'
import { resolveLanydRuntimeTarget } from '../lifecycle/lanyd-runtime-target'
import { LINUX_LIBC_FIRST_PROBE } from '../../node-runtime/linux-libc-probe'
import { execCommand } from '../../ssh/remote-exec/remote-exec-command'
import { prepareWindowsLanydHost } from '../host-state/lanyd-windows-host-preparation'
import {
  isWslLanydHostTarget,
  type LanydHostTarget,
  type LanydHostTransport
} from './lanyd-host-transport'
import {
  decideLanydMachineHome,
  lanydMachineDataRoot,
  lanydMachineHomeDir,
  lanydMachineHomeProbeCommand,
  lanydMachineOwnershipUnresolvedMessage,
  parseLanydMachineHomeProbe
} from '../host-state/lanyd-machine-home'
import {
  lanydMachineClaimCommand,
  readLanydMachineClaimAnswer
} from '../host-state/lanyd-machine-claim-command'
import { execLanydRemote, type LanydRemoteExecTarget } from './lanyd-remote-runtime-control'
import { readRemoteHomeCommand } from '../../ssh/remote-exec/ssh-remote-commands'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import {
  isWindowsRemoteHost,
  joinRemotePath,
  normalizeRemoteHome,
  validateRemoteHome,
  type RemoteHostPlatform
} from '../../ssh/remote-host/ssh-remote-platform'
import { detectRemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform-detection'
import { LanydHostUnsupportedError } from '../../lanyd/diagnostics/lanyd-host-unavailable'
import { rememberSshHostPlatform } from '../../ssh/remote-host/ssh-host-platform-memo'

/** Default SSH generic retains compatibility with lifecycle consumers requiring SSH-only fields. */
export type LanydRemoteContext<Target extends LanydHostTarget = SshTarget> = {
  activationRecord: LanydActivationRecord
  /** Select a compatible runtime when host glibc is below the default pin's floor. */
  serverTarget: NodeRuntimeTarget
  connection: LanydHostTransport
  host: RemoteHostPlatform
  /** Login or machine-specific home for shared-home isolation; userDataDir must follow the same owner. */
  remoteHome: string
  target: Target
  userDataDir: string
}

export async function resolveLanydRemoteContext<Target extends LanydHostTarget = SshTarget>(
  target: Target,
  connection: LanydHostTransport,
  signal?: AbortSignal,
  detectedHost?: RemoteHostPlatform,
  /**
   * Facts the caller already read on this host. `loginHome` serves only login-home placement;
   * `firstLibcProbeOutput` answers the libc probe's first command, whose fallbacks still run.
   */
  known: {
    loginHome?: string
    firstLibcProbeOutput?: string
    /** Replaces the plain activation record read; WSL reads its connect snapshot here. */
    readActivationRecord?: (
      target: LanydRemoteExecTarget & { remoteHome: string; userDataDir: string }
    ) => Promise<LanydActivationRecord>
  } = {}
): Promise<LanydRemoteContext<Target>> {
  const host = detectedHost ?? (await detectRemoteHostPlatform(connection, { signal }))
  if (!host) {
    throw new LanydHostUnsupportedError(
      isWslLanydHostTarget(target)
        ? 'Lany Agent’s server doesn’t support this WSL distro’s platform. Use an x64 or arm64 Linux distro.'
        : 'Lany Agent’s server doesn’t support this SSH host’s platform.'
    )
  }
  const remote = { conn: connection, host, signal }
  const { lanydHome: remoteHome, userDataDir } = await resolveLanydMachineHome(
    remote,
    !isWslLanydHostTarget(target),
    known.loginHome
  )
  let firstLibcProbeOutput = known.firstLibcProbeOutput
  const serverTarget = await resolveLanydRuntimeTarget({
    conn: connection,
    host,
    signal,
    ...(firstLibcProbeOutput === undefined
      ? {}
      : {
          exec: async (command: string) => {
            if (command === LINUX_LIBC_FIRST_PROBE && firstLibcProbeOutput !== undefined) {
              const output = firstLibcProbeOutput
              firstLibcProbeOutput = undefined
              return output
            }
            // The fallbacks run exactly as the default exec would.
            return execCommand(connection, command, { signal })
          }
        })
  })
  if (!isWslLanydHostTarget(target)) {
    rememberSshHostPlatform(target.id, host, serverTarget)
  }
  if (isWindowsRemoteHost(host)) {
    // Prepare pinned Node before even reading activation state on Windows.
    await prepareWindowsLanydHost({
      conn: connection,
      host,
      remoteHome,
      serverTarget,
      signal
    })
  }
  const activationRecord = await (known.readActivationRecord ?? readLanydActivationRecord)({
    ...remote,
    remoteHome,
    userDataDir
  })
  return {
    activationRecord,
    serverTarget,
    connection,
    host,
    remoteHome,
    target,
    userDataDir
  }
}

/** Resolve per-machine state for shared POSIX homes; Windows and WSL retain login-home placement. */
export async function resolveLanydMachineHome(
  remote: LanydRemoteExecTarget,
  keyByMachine: boolean,
  knownLoginHome?: string
): Promise<{ loginHome: string; lanydHome: string; userDataDir: string }> {
  const { host } = remote
  if (!keyByMachine || isWindowsRemoteHost(host)) {
    const loginHome = normalizeRemoteHome(
      knownLoginHome ?? (await execLanydRemote(remote, readRemoteHomeCommand(host))),
      host
    )
    if (!validateRemoteHome(loginHome, host)) {
      throw new Error(`Remote home is not a valid path: ${loginHome.slice(0, 100)}`)
    }
    return {
      loginHome,
      lanydHome: loginHome,
      userDataDir: joinRemotePath(host, loginHome, '.lany')
    }
  }
  const probe = parseLanydMachineHomeProbe(
    await execLanydRemote(remote, lanydMachineHomeProbeCommand(host)),
    host
  )
  const { loginHome } = probe
  let decision = decideLanydMachineHome(probe, host)
  if (decision.kind === 'unresolved') {
    throw new Error(
      lanydMachineOwnershipUnresolvedMessage(
        decision.machineKey,
        probe.identity?.hostname ?? null,
        decision.cause
      )
    )
  }
  if (decision.kind === 'claim') {
    const won = readLanydMachineClaimAnswer(
      await execLanydRemote(remote, lanydMachineClaimCommand(host, loginHome, decision.machineKey))
    )
    if (won.state !== 'present') {
      throw new Error(won.message)
    }
    decision =
      won.machineKey === decision.machineKey
        ? { kind: 'login-home' }
        : { kind: 'machine-home', machineKey: decision.machineKey }
  }
  if (decision.kind === 'login-home') {
    return {
      loginHome,
      lanydHome: loginHome,
      userDataDir: joinRemotePath(host, loginHome, '.lany')
    }
  }
  const lanydHome = lanydMachineHomeDir(host, loginHome, decision.machineKey)
  await execLanydRemote(remote, `umask 077; mkdir -p ${quotePosixShell(lanydHome)}`)
  return {
    loginHome,
    lanydHome,
    userDataDir: lanydMachineDataRoot(host, loginHome, decision.machineKey)
  }
}
