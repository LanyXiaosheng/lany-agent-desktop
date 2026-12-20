import {
  LANYD_NODE_RUNTIME_DIR_PREFIX,
  LANYD_NODE_RUNTIME_POSIX_EXECUTABLE,
  LANYD_RUNTIMES_DIRNAME
} from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import { LANYD_STANDALONE_POSIX_EXECUTABLE } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-standalone-executable'
import { quotePosixShell } from '../../../shared/shell/launch/shell-argument-quoting'
import { RELAY_REMOTE_DIR } from './remote-install-root'
import { LANYD_MACHINE_HOMES_DIRNAME } from '../host-state/lanyd-machine-home'

/** POSIX shell glob words for lanyd's pinned Node runtimes; machine homes may hold other architectures, so callers must self-test each match. */
export function lanydPosixNodeRuntimeGlobs(): [string, string] {
  const store = `${RELAY_REMOTE_DIR}/${LANYD_RUNTIMES_DIRNAME}/${LANYD_NODE_RUNTIME_DIR_PREFIX}`
  const executable = `/${LANYD_NODE_RUNTIME_POSIX_EXECUTABLE}`
  const machineStores = `${RELAY_REMOTE_DIR}/${LANYD_MACHINE_HOMES_DIRNAME}/`
  return [
    `"$HOME"/${quotePosixShell(store)}*${quotePosixShell(executable)}`,
    `"$HOME"/${quotePosixShell(machineStores)}*/${quotePosixShell(store)}*${quotePosixShell(executable)}`
  ]
}

/** POSIX shell glob words for installed standalone Bun `lanyd` slots (used by stdio bridge when no Node store is present). */
export function lanydPosixStandaloneBinaryGlobs(): [string, string] {
  const base = `${RELAY_REMOTE_DIR}/`
  const executable = `/${LANYD_STANDALONE_POSIX_EXECUTABLE}`
  const machineStores = `${RELAY_REMOTE_DIR}/${LANYD_MACHINE_HOMES_DIRNAME}/`
  return [
    `"$HOME"/${quotePosixShell(base)}*${quotePosixShell(executable)}`,
    `"$HOME"/${quotePosixShell(machineStores)}*/${quotePosixShell(base)}*${quotePosixShell(executable)}`
  ]
}
