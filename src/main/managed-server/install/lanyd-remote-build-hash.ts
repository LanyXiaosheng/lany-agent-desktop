import { LANYD_LAUNCHER_FILENAME } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { LANYD_BUILD_HASH_FILENAME } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-build-identity'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { execLanydRemote, type LanydRemoteExecTarget } from './lanyd-remote-runtime-control'
import { lanydWindowsSlotOpCommand } from './lanyd-remote-windows-node'
import { remoteSha256Command } from './remote-sha256-command'
import { LANYD_BUILD_HASH_MARKER as BUILD_HASH_MARKER } from '../host-state/lanyd-windows-host-script'
import {
  isWindowsRemoteHost,
  joinRemotePath,
  type RemoteHostPlatform
} from '../../ssh/remote-host/ssh-remote-platform'

export async function readRemoteLanydBuildHash(
  target: LanydRemoteExecTarget,
  remoteInstallDir: string
): Promise<string> {
  const output = await execLanydRemote(
    target,
    remoteLanydBuildHashCommand(target.host, remoteInstallDir)
  )
  const match = output.match(new RegExp(`${BUILD_HASH_MARKER}\\s+([a-fA-F0-9]{16})`, 'u'))
  if (!match?.[1]) {
    throw new Error('Could not verify the installed lanyd build hash.')
  }
  return match[1].toLowerCase()
}

export function remoteLanydBuildHashCommand(
  host: RemoteHostPlatform,
  remoteInstallDir: string
): string {
  if (isWindowsRemoteHost(host)) {
    return lanydWindowsSlotOpCommand(host, remoteInstallDir, 'build-hash', [
      joinRemotePath(host, remoteInstallDir, LANYD_LAUNCHER_FILENAME)
    ])
  }
  const buildHashPath = quotePosixShell(
    joinRemotePath(host, remoteInstallDir, LANYD_BUILD_HASH_FILENAME)
  )
  const standalonePath = quotePosixShell(joinRemotePath(host, remoteInstallDir, 'lanyd'))
  const path = quotePosixShell(joinRemotePath(host, remoteInstallDir, LANYD_LAUNCHER_FILENAME))
  // Prefer precomputed `.build-hash` for standalone Bun slots (avoids hashing a ~95 MB binary over SSH);
  // fall back to sha256sum/shasum on the launcher or standalone executable.
  return [
    `if [ -f ${standalonePath} ] && [ -r ${buildHashPath} ]; then`,
    `lany_hash=$(tr -d '\\r\\n' < ${buildHashPath});`,
    `case "$lany_hash" in [0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]) printf '%s %s\\n' ${quotePosixShell(BUILD_HASH_MARKER)} "$lany_hash"; exit 0;; esac; fi;`,
    `if [ -f ${standalonePath} ] && [ -r ${standalonePath} ]; then lany_target=${standalonePath};`,
    `elif [ -f ${path} ] && [ -r ${path} ]; then lany_target=${path}; else exit 1; fi;`,
    `lany_hash=$(${remoteSha256Command('"$lany_target"')});`,
    `case "$lany_hash" in [0-9a-fA-F][0-9a-fA-F]*) printf '%s %.16s\\n' ${quotePosixShell(BUILD_HASH_MARKER)} "$lany_hash";; esac`
  ].join(' ')
}
