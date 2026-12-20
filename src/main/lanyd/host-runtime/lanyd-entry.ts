import process from 'node:process'
import { startBackendCore } from '../../backend/core-runtime'
import { resolveUserDataPath } from './lanyd-app-paths'
import { prepareLanydCliLauncher } from '../serve-startup/lanyd-cli-launcher'
import { installLanydHostAdapters, runLanydQuitHandlers } from './lanyd-host-adapters'
import { prepareLanydSecretStoreAndMigrate } from '../credentials/lanyd-secret-store-startup'
import type { LanydHandle, LanydOptions } from '../serve-startup/lanyd-start-contract'
import { stampRuntimeSourceEnv } from '../../../shared/remote-runtime/host-catalog/runtime-source-env'
import { LANY_SERVE_SUPERVISED_ENV } from '../../../shared/remote-runtime/serve-supervisor/serve-supervised-terminal-durability'
import { trackManagedProviderRelayOwnership } from '../../provider-relay/provider-relay-ownership'

/** Resolve after transport readiness publishes the desktop-compatible serve payload. */
export async function startLanyd(options: LanydOptions = {}): Promise<LanydHandle> {
  installLanydHostAdapters()
  trackManagedProviderRelayOwnership()
  // Worker-row writers read the boot id synchronously; prime it before any worker starts.
  void import('../../system/system-boot').then(({ readSystemBootId }) => readSystemBootId())
  // Inherited terminal identity must not fence lanyd’s CLI children to the launching desktop.
  stampRuntimeSourceEnv(process.env, null)
  const userDataPath = resolveUserDataPath()
  // Override inherited data roots so CLI-shared Codex homes resolve on this host.
  process.env.LANY_USER_DATA_PATH = userDataPath
  return startBackendCore({
    userDataPath,
    supervised: process.env[LANY_SERVE_SUPERVISED_ENV] === '1',
    options,
    prepareCliLauncher: prepareLanydCliLauncher,
    prepareSecrets: prepareLanydSecretStoreAndMigrate,
    runQuitHandlers: runLanydQuitHandlers
  })
}
