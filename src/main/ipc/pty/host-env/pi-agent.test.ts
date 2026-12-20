import { describe, expect, it } from 'vitest'
import { getInheritedAgentSessionStampEnvKeysToDelete } from './pi-agent'

const EXPECTED_HOST_CREDENTIAL_KEYS = [
  'LANY_AZURE_DEVOPS_TOKEN',
  'LANY_AZURE_DEVOPS_PAT',
  'LANY_AZURE_DEVOPS_ACCESS_TOKEN',
  'LANY_GITEA_TOKEN',
  'LANY_BITBUCKET_ACCESS_TOKEN',
  'LANY_BITBUCKET_API_TOKEN'
] as const

describe('getInheritedAgentSessionStampEnvKeysToDelete', () => {
  it('includes all Lany Agent host credential keys unless overridden in spawnEnv', () => {
    const defaultDeletions = getInheritedAgentSessionStampEnvKeysToDelete(undefined)
    for (const key of EXPECTED_HOST_CREDENTIAL_KEYS) {
      expect(defaultDeletions).toContain(key)
    }

    const withOverride = getInheritedAgentSessionStampEnvKeysToDelete({
      LANY_AZURE_DEVOPS_TOKEN: 'explicit-value'
    })
    expect(withOverride).not.toContain('LANY_AZURE_DEVOPS_TOKEN')
    expect(withOverride).toContain('LANY_AZURE_DEVOPS_PAT')
    expect(withOverride).toContain('LANY_GITEA_TOKEN')
  })
})
