import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { LANYD_CLI_PACKAGE_FILENAME } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import {
  setAppEnvironment,
  type AppEnvironment
} from '../../../shared/app-lifecycle/app-environment'
import { createNodeServiceEnvironment } from '../../backend/node-service-environment'
import { setSecretStore } from '../../../shared/secure-storage/secret-store'
import { resolveLanydInstallRoot, resolveLanydPath } from './lanyd-app-paths'
import { getLanydCliLauncherPath } from '../serve-startup/lanyd-cli-launcher'
import { createLanydSecretStore, type LanydSecretStore } from '../credentials/lanyd-secret-store'
import { setSpeechServiceFactories } from '../../speech/speech-runtime-service'
import { lanydSpeechServiceFactories } from './lanyd-speech-services'
import { enableOsTrustForLanyRequests } from '../../network/node-system-ca'

let quitRegisteredHandlers = (): void => {}

export function runLanydQuitHandlers(): void {
  quitRegisteredHandlers()
}

function createNodeAppEnvironment(): AppEnvironment {
  const host = createNodeServiceEnvironment({
    getPath: resolveLanydPath,
    getAppPath: () => resolveLanydInstallRoot(),
    getVersion: () => process.env.LANY_VERSION ?? '0.0.0-lanyd',
    isPackaged: () => true,
    getCliLauncherPath: getLanydCliLauncherPath
  })
  quitRegisteredHandlers = host.runQuitHandlers
  return host.environment
}

let lanydSecretStore: LanydSecretStore | null = null

export async function prepareLanydSecretStore(
  keyDir: string,
  userDataPath: string
): Promise<boolean> {
  if (!lanydSecretStore) {
    throw new Error('lanyd_secret_store_not_installed — call installLanydHostAdapters() first')
  }
  return lanydSecretStore.prepare({ keyDir, userDataPath })
}

/** Stamp the bundle’s own release so inherited desktop versions cannot misidentify this server. */
export function stampLanydAppVersion(installRoot: () => string = resolveLanydInstallRoot): void {
  let version: unknown
  try {
    const path = join(installRoot(), ...LANYD_CLI_PACKAGE_FILENAME.split('/'))
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'))
    version = parsed && typeof parsed === 'object' && 'version' in parsed ? parsed.version : null
  } catch {
    return
  }
  if (typeof version === 'string' && version.length > 0) {
    process.env.LANY_APP_VERSION = version
  }
}

export function installLanydHostAdapters(): void {
  enableOsTrustForLanyRequests()
  stampLanydAppVersion()
  setAppEnvironment(createNodeAppEnvironment())
  lanydSecretStore = createLanydSecretStore()
  setSecretStore(lanydSecretStore)
  setSpeechServiceFactories(lanydSpeechServiceFactories)
}
