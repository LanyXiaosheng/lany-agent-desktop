import { describe, expect, it, vi } from 'vitest'
import type { LanydTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { LanydHostTransport } from '../../managed-server/install/lanyd-host-transport'
import { WslLanydConnectionManager } from './wsl-lanyd-connection'
import type { WslLanydConnectionStatus } from './wsl-lanyd-connection-status'
import { wslLanydDeferredUpdate } from './wsl-lanyd-update-admission'

// A dead incumbent with a live attachable daemon (#52171 QA variant 3), as its census reads it.
const stopped: LanydTerminalCensus = {
  liveSessions: null,
  startedSinceActivation: null,
  daemonProtocolVersion: null,
  inProcessSessions: 0,
  incumbentStopped: true
}

// The deploy's deferral reaches the row as a failed connect's status; every row hint must survive.
describe('a stopped-server deferral on a plain connect', () => {
  it('publishes incumbentStopped and the incumbent pin to the host row', async () => {
    const deferredUpdate = await wslLanydDeferredUpdate(
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the slot is read only for a policy refusal.
      {} as never,
      {
        code: 'lanyd_update_terminal_census_unavailable',
        reason: 'lanyd v1 is not running and could not be started',
        fullVersion: 'v2',
        forceable: true
      },
      '1.0.0',
      { version: 'v1', census: stopped }
    )
    const published: WslLanydConnectionStatus[] = []
    const manager = new WslLanydConnectionManager({
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stubbed deploy never uses the transport.
      createTransport: () => ({}) as LanydHostTransport,
      deployAndLaunch: async (distro) => ({ outcome: 'deferred', distro, ...deferredUpdate }),
      onChange: vi.fn((_distro, _connection, status: WslLanydConnectionStatus) => {
        published.push(status)
      })
    })
    await expect(manager.ensure('Ubuntu')).rejects.toThrow()
    const failed = published.find((status) => status.state === 'failed')
    expect(failed?.state === 'failed' ? failed.deferredUpdate : undefined).toMatchObject({
      code: 'lanyd_update_terminal_census_unavailable',
      forceable: true,
      incumbentVersion: 'v1',
      incumbentStopped: true
    })
  })
})
