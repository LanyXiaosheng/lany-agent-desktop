import { join } from 'node:path'
import { prepareLanydSecretStore } from '../host-runtime/lanyd-host-adapters'

export async function prepareLanydSecretStoreAndMigrate(userDataPath: string): Promise<void> {
  const { getSecretStore } = await import('../../../shared/secure-storage/secret-store')
  const { reportSecretProtectionGap } = await import('../../host/secret-protection-report')
  const { migratePlaintextCredentials, lanydCredentialRoot } =
    await import('./lanyd-plaintext-credential-migration')
  // Keep sealing keys outside disposable LANY_USER_DATA roots.
  if (await prepareLanydSecretStore(lanydCredentialRoot(), userDataPath)) {
    await migratePlaintextCredentials(getSecretStore())
  }
  reportSecretProtectionGap({ dataFile: join(userDataPath, 'lany-data.json') })
}
