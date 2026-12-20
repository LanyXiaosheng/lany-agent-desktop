import { describe, expect, it } from 'vitest'
import type { LanydTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import { emptyLanydActivationRecord } from '../activation/lanyd-activation-record'
import { CURRENT_LANYD_DAEMON_PROTOCOL } from '../activation/lanyd-daemon-protocol-crossing'
import { planLanydUpdate } from '../activation/lanyd-update-plan'
import { managedLanydUpdateForce } from './lanyd-managed-update-decision'

// What a released lanyd answers when its daemon never started: no session or in-process count.
const OLDER_SERVER_UNCOUNTED: LanydTerminalCensus = {
  liveSessions: null,
  startedSinceActivation: null,
  daemonProtocolVersion: null,
  answered: true
}

function planWith(force: ReturnType<typeof managedLanydUpdateForce>) {
  return planLanydUpdate({
    record: { ...emptyLanydActivationRecord(), active: 'v1' },
    candidateVersion: 'v2',
    census: OLDER_SERVER_UNCOUNTED,
    candidateDaemonProtocol: CURRENT_LANYD_DAEMON_PROTOCOL,
    // The candidate proved no daemon alive: the only terminals left run inside lanyd.
    hostDaemonProtocols: [],
    force
  })
}

describe('managedLanydUpdateForce', () => {
  it('keeps a bare force (CLI --force) deferring over an uncounted census', () => {
    const force = managedLanydUpdateForce({ force: true })
    expect(force).toBe('live-terminals')
    expect(planWith(force)).toMatchObject({ action: 'defer', forceable: true })
  })

  it('lets a confirmed force (CLI --force --yes) pass once no daemon is alive', () => {
    const force = managedLanydUpdateForce({ force: true, endInProcessTerminals: true })
    expect(force).toBe(true)
    expect(planWith(force)).toMatchObject({ action: 'proceed', preservesLiveDaemon: false })
  })

  it('ignores the confirmation without force', () => {
    expect(managedLanydUpdateForce({ force: false, endInProcessTerminals: true })).toBe(false)
    expect(managedLanydUpdateForce({ endInProcessTerminals: true })).toBeUndefined()
  })

  it('keeps the desktop Update anyway levels', () => {
    expect(
      managedLanydUpdateForce({
        force: true,
        pastLiveTerminals: { incumbentVersion: 'v1', uncounted: true }
      })
    ).toBe(true)
    expect(managedLanydUpdateForce({ pastLiveTerminals: { incumbentVersion: 'v1' } })).toBe(
      'live-terminals'
    )
  })
})
