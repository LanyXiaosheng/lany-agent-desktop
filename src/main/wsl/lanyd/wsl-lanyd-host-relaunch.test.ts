import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LanydTerminalCensus } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import type { LanydSlotOptions } from '../../managed-server/activation/lanyd-recovery-slot'
import type { LanydRemoteContext } from '../../managed-server/install/lanyd-remote-context'
import type { ServeReadiness } from '../../server/serve-readiness'
import type { WslLanydHostTarget } from './wsl-lanyd-host-target'
import type { WslLanydIncumbent } from './wsl-lanyd-incumbent'

const { stopIncumbent, wakeStoppedManagedLanyd } = vi.hoisted(() => ({
  stopIncumbent: vi.fn(),
  wakeStoppedManagedLanyd: vi.fn()
}))
// The real fenced stop runs; only the lock, record and remote stop are faked.
vi.mock('../../managed-server/activation/lanyd-activation-lock', () => ({
  withLanydActivationLock: async (_slot: unknown, run: (lock: unknown) => unknown) =>
    await run({ retain: () => {} })
}))
vi.mock('../../managed-server/activation/lanyd-activation-record-store', () => ({
  readLanydActivationRecord: async () => ({ active: '1.4.269' })
}))
vi.mock(import('../../managed-server/lifecycle/lanyd-managed-remote-stop'), async (original) => ({
  ...(await original()),
  readRemoteLanydManagedStopTarget: async () => ({
    state: 'ready',
    fencedManagedStop: true,
    context: {
      version: '1.4.269',
      runtimeId: 'test-runtime',
      instance: {
        pid: 1,
        startedAtMs: 2000,
        nonce: 'test-start',
        lockPath: '/home/qa/.lany/lanyd.lock'
      }
    }
  })
}))
vi.mock('../../managed-server/lifecycle/lanyd-rollback-terminal-barrier', () => ({
  stopIncumbentBehindTerminalBarrier: stopIncumbent
}))
vi.mock('../../managed-server/lifecycle/lanyd-managed-wake', () => ({ wakeStoppedManagedLanyd }))

const { relaunchAsWslHost } = await import('./wsl-lanyd-host-relaunch')

const IDLE: LanydTerminalCensus = {
  liveSessions: 0,
  startedSinceActivation: 0,
  daemonProtocolVersion: null,
  inProcessSessions: 0,
  chatSessions: 0,
  answered: true
}

let environment = 0

function relaunch(census: LanydTerminalCensus, recounted: LanydTerminalCensus = census) {
  const incumbent: WslLanydIncumbent = {
    census,
    readiness: null,
    recount: async () => ({ ...recounted, admissionClosedUntil: 60_000 }),
    releaseAdmission: async () => {}
  }
  // Restarts are remembered per environment for the session; keep cases independent.
  environment += 1
  return relaunchAsWslHost({
    environmentId: `wsl-${environment}`,
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the stubbed incumbent read and stop never touch the context.
    context: {} as LanydRemoteContext<WslLanydHostTarget>,
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the mocked lock, record, stop and wake never read the slot.
    slot: {} as LanydSlotOptions,
    fullVersion: '1.4.269',
    paired: null,
    moveRunning: false,
    readIncumbent: async () => incumbent,
    reprobe: async () => ({
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the relaunch only passes readiness through.
      readiness: {} as ServeReadiness,
      launch: 'wsl-host' as const
    })
  })
}

describe('relaunchAsWslHost', () => {
  beforeEach(() => {
    stopIncumbent.mockReset()
    wakeStoppedManagedLanyd.mockReset()
    stopIncumbent.mockResolvedValue({ state: 'retired' })
    wakeStoppedManagedLanyd.mockResolvedValue({ outcome: 'started' })
  })

  it('restarts a server with no terminals and no chats', async () => {
    const result = await relaunch(IDLE)
    expect(result).toMatchObject({ ready: true, deferredUpdate: null })
    expect(stopIncumbent).toHaveBeenCalledTimes(1)
    expect(wakeStoppedManagedLanyd).toHaveBeenCalledTimes(1)
  })

  it('keeps a server running a native chat with no terminals', async () => {
    const result = await relaunch({ ...IDLE, chatSessions: 1 })
    expect(result).toMatchObject({
      ready: true,
      deferredUpdate: { reason: expect.stringContaining('1 chat runs on it') }
    })
    expect(stopIncumbent).not.toHaveBeenCalled()
  })

  it('treats a server that cannot report its chats as running one', async () => {
    const { chatSessions: _, ...older } = IDLE
    for (const census of [older, { ...IDLE, chatSessions: null }]) {
      const result = await relaunch(census)
      expect(result).toMatchObject({
        ready: true,
        deferredUpdate: { reason: expect.stringContaining('could not tell whether a chat runs') }
      })
    }
    expect(stopIncumbent).not.toHaveBeenCalled()
  })

  it('keeps the server when a chat starts before the fenced recount', async () => {
    const result = await relaunch(IDLE, { ...IDLE, chatSessions: 2 })
    expect(result).toMatchObject({
      ready: true,
      deferredUpdate: { reason: expect.stringContaining('2 chats run on it') }
    })
    expect(stopIncumbent).not.toHaveBeenCalled()
    expect(wakeStoppedManagedLanyd).not.toHaveBeenCalled()
  })
})
