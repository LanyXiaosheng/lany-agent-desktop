import { describe, expect, it, vi } from 'vitest'
import { emptyLanydActivationRecord } from '../../managed-server/activation/lanyd-activation-record'
import { CURRENT_LANYD_DAEMON_PROTOCOL } from '../../managed-server/activation/lanyd-daemon-protocol-crossing'
import { planLanydUpdate } from '../../managed-server/activation/lanyd-update-plan'
import { getRemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import { readWslLanydIncumbent, type WslLanydIncumbentDependencies } from './wsl-lanyd-incumbent'

const record = {
  ...emptyLanydActivationRecord(),
  active: '0.1.0+old',
  activatedAt: '2026-11-01T00:00:00.000Z'
}

// The wake outcomes that leave the incumbent stopped and uncounted.
type Wake = { outcome: 'unverifiable' } | { outcome: 'fenced' }

async function incumbentAfterWake(wake: Wake) {
  const census = vi.fn<WslLanydIncumbentDependencies['census']>()
  const dependencies: WslLanydIncumbentDependencies = {
    wake: async () => wake,
    probe: vi.fn(),
    readBuildHash: vi.fn(),
    listen: vi.fn(),
    census,
    provenStopped: vi.fn()
  }
  const incumbent = await readWslLanydIncumbent(
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a refused wake returns before any other context or slot field is read.
    { context: { activationRecord: record } as never, slot: {} as never },
    dependencies
  )
  expect(census).not.toHaveBeenCalled()
  return incumbent
}

// An incumbent Lany Agent never started has no daemon to ask; blaming the daemon hid the real check (#51014).
describe('readWslLanydIncumbent when the incumbent cannot be woken', () => {
  it.each([false, 'live-terminals', true] as const)(
    'names the inconclusive liveness check, not a silent daemon (force %s)',
    async (force) => {
      const incumbent = await incumbentAfterWake({ outcome: 'unverifiable' })
      expect(incumbent.readiness).toBeNull()
      expect(incumbent.census.liveSessions).toBeNull()
      const plan = planLanydUpdate({
        record,
        candidateVersion: '0.1.0+new',
        census: incumbent.census,
        candidateDaemonProtocol: CURRENT_LANYD_DAEMON_PROTOCOL,
        force
      })
      expect(plan).toMatchObject({
        action: 'defer',
        code:
          force === true
            ? 'lanyd_update_daemon_protocol_unverifiable'
            : 'lanyd_update_terminal_census_unavailable'
      })
      expect(plan).not.toHaveProperty('forceable')
      const reason = 'reason' in plan ? plan.reason : ''
      expect(reason).toContain('could not tell whether lanyd 0.1.0+old is still running')
      expect(reason).not.toMatch(/terminal daemon did not (answer|report)/)
      expect((await incumbent.recount()).unansweredBecause).toBe(incumbent.census.unansweredBecause)
    }
  )

  it('names a held activation lock', async () => {
    const incumbent = await incumbentAfterWake({ outcome: 'fenced' })
    expect(incumbent.census.unansweredBecause).toContain('activation lock')
  })
})

// An app update can end the incumbent for good; a wake that fails then must not defer forever (#52171).
describe('readWslLanydIncumbent when waking the incumbent fails', () => {
  async function failedWake(
    provenStopped: WslLanydIncumbentDependencies['provenStopped'],
    failure = new Error('The lanyd never published an lany_server_ready line.')
  ) {
    const census = vi.fn<WslLanydIncumbentDependencies['census']>()
    const incumbent = await readWslLanydIncumbent(
      {
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a failed wake reads only the record and the slot paths.
        context: {
          activationRecord: record,
          remoteHome: '/home/u',
          host: getRemoteHostPlatform('linux-x64')
        } as never,
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stubbed stop proof never reads the slot.
        slot: {} as never
      },
      {
        wake: async () => {
          throw failure
        },
        probe: vi.fn(),
        readBuildHash: vi.fn(),
        listen: vi.fn(),
        census,
        provenStopped
      }
    )
    expect(census).not.toHaveBeenCalled()
    return incumbent
  }

  const plan = (census: Parameters<typeof planLanydUpdate>[0]['census'], daemons?: number[]) =>
    planLanydUpdate({
      record,
      candidateVersion: '0.1.0+new',
      census,
      candidateDaemonProtocol: CURRENT_LANYD_DAEMON_PROTOCOL,
      ...(daemons ? { hostDaemonProtocols: daemons } : {})
    })

  it('updates past a proven-dead incumbent once the candidate finds no live daemon', async () => {
    const incumbent = await failedWake(async () => true)
    expect(incumbent.readiness).toBeNull()
    expect(incumbent.census).toMatchObject({ incumbentStopped: true, inProcessSessions: 0 })
    expect(incumbent.census.unansweredBecause).toContain('lany_server_ready')
    expect(plan(incumbent.census, [])).toMatchObject({
      action: 'proceed',
      preservesLiveDaemon: false
    })
    expect(await incumbent.recount()).toBe(incumbent.census)
  })

  it('stays uncounted when the failed incumbent may still be running', async () => {
    const incumbent = await failedWake(async () => false)
    expect(incumbent.census.incumbentStopped).toBeUndefined()
    expect(plan(incumbent.census, [])).toMatchObject({
      action: 'defer',
      code: 'lanyd_update_terminal_census_unavailable'
    })
  })

  it('recounts as uncounted once another client started the incumbent', async () => {
    const provenStopped = vi
      .fn<WslLanydIncumbentDependencies['provenStopped']>()
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false)
    const incumbent = await failedWake(provenStopped)
    const recounted = await incumbent.recount()
    expect(recounted.incumbentStopped).toBeUndefined()
    expect(plan(recounted, [])).toMatchObject({ action: 'defer' })
  })

  // The launch error carries an lanyd.log tail; that must not reach the deferral reason or the UI.
  it('names the failed start by its first line only', async () => {
    const tail = 'Last lines of lanyd.log:\nsecret-ish log line'
    const incumbent = await failedWake(async () => true, new Error(`${'x'.repeat(400)}\n${tail}`))
    const because = incumbent.census.unansweredBecause ?? ''
    expect(because).not.toContain('lanyd.log')
    expect(because.length).toBeLessThan(400)
  })
})
