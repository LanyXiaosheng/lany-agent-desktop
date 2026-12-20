import {
  LANYD_BUILD_TARGET_FILENAME,
  LANYD_LAUNCHER_FILENAME,
  LANYD_SERVER_ENTRY_FILENAME,
  LANYD_NODE_RUNTIME_DIR_PREFIX,
  LANYD_NODE_RUNTIME_MARKER_FILENAME,
  LANYD_NODE_RUNTIME_POSIX_EXECUTABLE,
  LANYD_RUNTIMES_DIRNAME,
  lanydBunRuntimeFilename
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { LANYD_STANDALONE_POSIX_EXECUTABLE } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-executable'
import { assertPosixLanydHost } from './lanyd-remote-host-support'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { joinRemotePath, type RemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'

// Assign the long slot path once to reduce command size on the wire.
function assignLanydSlot(directory: string): string {
  return `lanyd_slot=${quotePosixShell(directory.replace(/\/+$/, ''))}; `
}

// Rollback must still accept legacy single-entry slots; standalone binaries need no script entry.
export function selectLanydSlotEntryCommand(host: RemoteHostPlatform, directory: string): string {
  assertPosixLanydHost(host)
  const standalone = `"$lanyd_slot"/${quotePosixShell(LANYD_STANDALONE_POSIX_EXECUTABLE)}`
  const server = `"$lanyd_slot"/${quotePosixShell(LANYD_SERVER_ENTRY_FILENAME)}`
  const launcher = `"$lanyd_slot"/${quotePosixShell(LANYD_LAUNCHER_FILENAME)}`
  return (
    `${assignLanydSlot(directory)}` +
    `if [ -x ${standalone} ]; then lanyd_entry=; ` +
    `elif [ -f ${server} ]; then lanyd_entry=${server}; else lanyd_entry=${launcher}; fi`
  )
}

/** Set $lanyd_runtime or exit 78; callers decide what an absent marker means. */
export function lanydNodeSlotRuntimeCommand(
  host: RemoteHostPlatform,
  directory: string,
  dirVar?: string
): string {
  assertPosixLanydHost(host)
  const slotVar = dirVar ?? 'lanyd_slot'
  const nodeMarker = `"$${slotVar}"/${quotePosixShell(LANYD_NODE_RUNTIME_MARKER_FILENAME)}`
  const nodeRuntimePrefix = `"\${${slotVar}%/*}"/${quotePosixShell(
    `${LANYD_RUNTIMES_DIRNAME}/${LANYD_NODE_RUNTIME_DIR_PREFIX}`
  )}`
  const nodeExecutable = quotePosixShell(`/${LANYD_NODE_RUNTIME_POSIX_EXECUTABLE}`)
  return (
    `${dirVar ? '' : assignLanydSlot(directory)}lanyd_node_sha=$(cat ${nodeMarker}) || exit 78; ` +
    // The digest becomes a path segment; reject non-SHA256 values.
    // Leading ( keeps the case pattern parseable inside command substitution.
    'case "$lanyd_node_sha" in ("" | *[!0-9a-f]*) exit 78;; esac; ' +
    '[ "${#lanyd_node_sha}" -eq 64 ] || exit 78; ' +
    `lanyd_runtime=${nodeRuntimePrefix}"$lanyd_node_sha"${nodeExecutable}; ` +
    '[ -x "$lanyd_runtime" ] || exit 78; '
  )
}

/** Keeps address space small under RLIMIT_AS: undici's WASM memory otherwise reserves 4-9 GiB (#37538).
 * Caps any WASM memory in lanyd at 64 MiB. Pinned Node only: older host Node rejects the flag. */
const LANYD_PINNED_NODE_FLAGS = '--disable-wasm-trap-handler --wasm-max-mem-pages=1024'

/** Also sets $lanyd_runtime_flags. Legacy host Node fallback must never hide an incomplete Node or Bun slot. */
export function selectLanydSlotRuntimeCommand(
  host: RemoteHostPlatform,
  directory: string,
  legacyNodePath: string,
  options: { dirVar?: string } = {}
): string {
  assertPosixLanydHost(host)
  const inDir = (name: string): string =>
    options.dirVar
      ? `"$${options.dirVar}"/${quotePosixShell(name)}`
      : quotePosixShell(joinRemotePath(host, directory, name))
  const standalone = inDir(LANYD_STANDALONE_POSIX_EXECUTABLE)
  const nodeMarker = inDir(LANYD_NODE_RUNTIME_MARKER_FILENAME)
  const runtime = inDir(lanydBunRuntimeFilename(host.os))
  const target = inDir(LANYD_BUILD_TARGET_FILENAME)
  return (
    // One compound command: launch chains it with && after cd.
    `if [ -x ${standalone} ]; then lanyd_runtime=${standalone}; lanyd_runtime_flags=; ` +
    `elif [ -e ${nodeMarker} ]; then ${lanydNodeSlotRuntimeCommand(host, directory, options.dirVar)}` +
    `lanyd_runtime_flags=${quotePosixShell(LANYD_PINNED_NODE_FLAGS)}; ` +
    `elif [ -e ${target} ] || [ -e ${runtime} ]; then ` +
    `[ -x ${runtime} ] || exit 78; lanyd_runtime=${runtime}; lanyd_runtime_flags=; ` +
    `else lanyd_runtime=${quotePosixShell(legacyNodePath)}; lanyd_runtime_flags=; fi`
  )
}
