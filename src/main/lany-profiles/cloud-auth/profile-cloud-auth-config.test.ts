import { afterEach, describe, expect, it } from 'vitest'
import { installFakeAppEnvironment } from '../../../../config/scripts/test-runtime/environment/vitest-host-ports-setup'
import { hasAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import {
  allowsPlaintextLanyCloudSession,
  getLanyCloudAuthConfig,
  getLanyPushGatewayUrl,
  isLanyCloudDevAuthEnabled
} from './profile-cloud-auth-config'

const DEV_OVERRIDES = {
  LANY_CLOUD_API_URL: 'http://127.0.0.1:8787',
  LANY_CLOUD_CLIENT_ID: 'local-client',
  LANY_CLOUD_DEV_AUTH: '1',
  LANY_CLOUD_ALLOW_PLAINTEXT_SESSION: '1'
}

describe('Lany Agent cloud auth config read from the installed app environment', () => {
  afterEach(() => installFakeAppEnvironment())

  it('refuses dev auth, plaintext sessions and HTTP endpoints in a packaged host', () => {
    installFakeAppEnvironment({ isPackaged: () => true })

    expect(isLanyCloudDevAuthEnabled(DEV_OVERRIDES)).toBe(false)
    expect(allowsPlaintextLanyCloudSession(DEV_OVERRIDES)).toBe(false)
    expect(getLanyCloudAuthConfig(DEV_OVERRIDES)).toEqual({
      configured: false,
      setupMessage: 'Lany Agent Cloud sign-in is not configured for this build.'
    })
    expect(getLanyPushGatewayUrl({ LANY_PUSH_GATEWAY_URL: 'http://127.0.0.1:9000' })).toBe(
      'https://push.lanyxiaosheng.com'
    )
    expect(getLanyCloudAuthConfig({})).toMatchObject({
      configured: true,
      config: { apiBaseUrl: 'https://login.lanyxiaosheng.com', clientId: 'lany-desktop' }
    })
  })

  it('allows the dev overrides in an unpackaged host', () => {
    installFakeAppEnvironment({ isPackaged: () => false })

    expect(isLanyCloudDevAuthEnabled(DEV_OVERRIDES)).toBe(true)
    expect(allowsPlaintextLanyCloudSession(DEV_OVERRIDES)).toBe(true)
    expect(getLanyCloudAuthConfig(DEV_OVERRIDES)).toMatchObject({
      configured: true,
      config: { apiBaseUrl: 'http://127.0.0.1:8787', clientId: 'local-client' }
    })
    expect(getLanyCloudAuthConfig({})).toMatchObject({ configured: false })
  })

  it('ignores LANY_CLOUD_* env overrides in a packaged managed host', () => {
    installFakeAppEnvironment({ isPackaged: () => true })

    expect(
      getLanyCloudAuthConfig(
        {
          LANY_CLOUD_API_URL: 'https://spoofed.example.com',
          LANY_CLOUD_CLIENT_ID: 'spoofed-client'
        },
        true,
        true
      )
    ).toMatchObject({
      configured: true,
      config: {
        apiBaseUrl: 'https://login.lanyxiaosheng.com',
        authorizeEndpoint: 'https://login.lanyxiaosheng.com/v1/desktop/auth/authorize',
        clientId: 'lany-desktop'
      }
    })
  })

  it('reads as unpackaged when no app environment is installed, as a bare Node import did', () => {
    // Test setup installs a fake environment, and there is no uninstall API.
    Reflect.deleteProperty(globalThis, Symbol.for('lany.host.appEnvironment'))
    expect(hasAppEnvironment()).toBe(false)

    expect(isLanyCloudDevAuthEnabled(DEV_OVERRIDES)).toBe(true)
    expect(getLanyCloudAuthConfig({})).toMatchObject({ configured: false })
  })
})
