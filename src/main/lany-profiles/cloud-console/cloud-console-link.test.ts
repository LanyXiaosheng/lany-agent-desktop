import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../profile-index-store', () => ({
  ensureActiveLanyProfile: () => ({ profile: { cloud: { userId: 'usr_1' } } })
}))
vi.mock('../cloud-session/profile-cloud-session-refresh', () => ({
  runWithFreshLanyCloudSession: async (
    _config: unknown,
    _active: unknown,
    _path: string,
    operation: (session: unknown) => Promise<unknown>
  ) => ({
    status: 'ok',
    value: await operation({ accessToken: 'access-1', capabilities: {} })
  })
}))

import { installFakeAppEnvironment } from '../../../../config/scripts/test-runtime/environment/vitest-host-ports-setup'
import { setMainHttpClient } from '../../network/http-client'
import {
  acceptedTicketUrl,
  CLOUD_CONSOLE_TICKET_PATH,
  openLanyCloudConsole
} from './cloud-console-link'

describe('acceptedTicketUrl', () => {
  const allowed = ['https://console.lanyxiaosheng.com', 'https://login.lanyxiaosheng.com']

  it('opens a ticket URL only on an allowed origin, without credentials, over http(s)', () => {
    const ticket = 'https://console.lanyxiaosheng.com/console/ticket?t=abc'
    expect(acceptedTicketUrl(ticket, allowed)).toBe(ticket)
    expect(
      acceptedTicketUrl('https://console.lanyxiaosheng.com.evil.test/console', allowed)
    ).toBeNull()
    expect(
      acceptedTicketUrl('https://evil.test/?u=https://console.lanyxiaosheng.com', allowed)
    ).toBeNull()
    expect(
      acceptedTicketUrl('https://user:pw@console.lanyxiaosheng.com/console', allowed)
    ).toBeNull()
    expect(acceptedTicketUrl('http://console.lanyxiaosheng.com/console', allowed)).toBeNull()
    expect(acceptedTicketUrl('javascript:alert(1)', allowed)).toBeNull()
    expect(acceptedTicketUrl('file:///etc/passwd', allowed)).toBeNull()
    expect(acceptedTicketUrl({ url: ticket }, allowed)).toBeNull()
    expect(acceptedTicketUrl('not a url', allowed)).toBeNull()
  })
})

describe('openLanyCloudConsole', () => {
  afterEach(() => {
    setMainHttpClient(null)
    installFakeAppEnvironment()
  })

  it("mints the ticket through the app's session fetch by default", async () => {
    const sessionFetch = vi.fn(async (url: string) => {
      const ticketUrl = new URL('/console/ticket?t=abc', url).toString()
      return new Response(JSON.stringify({ url: ticketUrl }))
    })
    installFakeAppEnvironment({ isPackaged: () => true })
    setMainHttpClient({ fetch: sessionFetch, proxySession: () => null })
    const openBrowser = vi.fn(async () => undefined)
    await expect(openLanyCloudConsole('/tmp/lany', 'home', openBrowser)).resolves.toEqual({
      status: 'opened',
      signedIn: true
    })
    expect(sessionFetch).toHaveBeenCalledWith(
      expect.stringContaining(CLOUD_CONSOLE_TICKET_PATH),
      expect.objectContaining({ method: 'POST', credentials: 'omit' })
    )
  })
})
