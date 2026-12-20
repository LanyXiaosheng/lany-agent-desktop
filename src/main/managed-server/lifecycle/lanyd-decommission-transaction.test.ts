import { describe, expect, it } from 'vitest'
import {
  parseLanydActivationTransaction,
  planLanydTransactionRecovery,
  serializeLanydActivationTransaction
} from '../activation/lanyd-activation-transaction'
import {
  committedLanydDecommissionRecord,
  createLanydDecommissionTransaction,
  withLanydDecommissionProcessExited,
  withLanydDecommissionStopDispatched
} from './lanyd-decommission-transaction'
import { FakeLanydHost, NEW } from '../activation/lanyd-activation-host-test-harness'
import type { LanydManagedStopRequest } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'

const T = new Date('2026-02-02T00:00:00.000Z')
const ID = '7f1c2a7e-6c1b-4a8e-9f0e-0a1b2c3d4e5f'
const before = { ...FakeLanydHost.newRecord(), active: NEW }
const prepared = createLanydDecommissionTransaction({
  transactionId: ID,
  recordBefore: before,
  now: T
})
const request: LanydManagedStopRequest = {
  schemaVersion: 1,
  transactionId: ID,
  version: NEW,
  runtimeId: 'runtime-1',
  instance: { pid: 42, startedAtMs: 5, nonce: 'nonce', lockPath: '/home/u/.lany/lanyd.lock' },
  retireIdleDaemon: true
}
const dispatched = withLanydDecommissionStopDispatched(prepared, request, T)
const exited = withLanydDecommissionProcessExited(dispatched, T)

describe('the decommission journal entry', () => {
  it('journals a recordAfter released desktops still read, and commits the app version', () => {
    // Frozen validation from released desktops must continue accepting new stop journals.
    const releasedDefect = (journal: typeof prepared): string | null => {
      const b = journal.recordBefore
      const deactivated = {
        schemaVersion: 1,
        active: null,
        previous: b.active,
        activatedAt: null,
        snapshot: null
      }
      return `${JSON.stringify(journal.recordAfter, null, 2)}\n` ===
        `${JSON.stringify(deactivated, null, 2)}\n`
        ? null
        : 'recordAfter is not the deactivated recordBefore'
    }
    const versionedBefore = { ...before, activeAppVersion: '1.5.0', rolledBackFrom: '0.9.0+ff01' }
    const versioned = createLanydDecommissionTransaction({
      transactionId: ID,
      recordBefore: versionedBefore,
      now: T
    })
    const journal = JSON.parse(serializeLanydActivationTransaction(versioned))
    expect(releasedDefect(journal)).toBeNull()
    const interrupted = withLanydDecommissionProcessExited(
      withLanydDecommissionStopDispatched(versioned, request, T),
      T
    )
    const stored = parseLanydActivationTransaction(serializeLanydActivationTransaction(interrupted))
    if (stored.state !== 'ok') {
      throw new Error('Expected the persisted decommission transaction to be readable')
    }
    expect(planLanydTransactionRecovery(stored.transaction, versionedBefore)).toMatchObject({
      action: 'confirm-decommissioned',
      record: { active: null, activeAppVersion: '1.5.0', rolledBackFrom: '0.9.0+ff01' }
    })
    expect(committedLanydDecommissionRecord(versioned)).toMatchObject({
      previous: NEW,
      activeAppVersion: '1.5.0'
    })
  })

  it.each([
    ['a dispatched phase without its request', { ...dispatched, request: null }],
    ['a request before dispatch', { ...prepared, request }],
    [
      'a request for another transaction',
      {
        ...dispatched,
        request: { ...request, transactionId: '5a7e1f0c-3b2d-4e6f-9a8b-7c6d5e4f3a2b' }
      }
    ],
    [
      'a request for another version',
      { ...dispatched, request: { ...request, version: '0.9.0+ff01' } }
    ],
    ['a recordAfter that still serves', { ...prepared, recordAfter: before }]
  ])('reads %s as unreadable, keeping the fence', (_name, transaction) => {
    expect(parseLanydActivationTransaction(JSON.stringify(transaction))).toMatchObject({
      state: 'unreadable'
    })
  })

  it('plans recovery from what the host is known to have done', () => {
    const after = prepared.recordAfter
    expect(planLanydTransactionRecovery(prepared, before)).toEqual({
      action: 'keep-serving',
      version: NEW
    })
    expect(planLanydTransactionRecovery(dispatched, before)).toEqual({
      action: 'resume-stop',
      request,
      record: after
    })
    expect(planLanydTransactionRecovery(exited, before)).toEqual({
      action: 'confirm-decommissioned',
      version: NEW,
      record: after
    })
    expect(planLanydTransactionRecovery(dispatched, after)).toEqual({
      action: 'confirm-decommissioned',
      version: NEW,
      record: null
    })
    expect(planLanydTransactionRecovery(dispatched, { ...after, previous: null })).toMatchObject({
      action: 'refuse'
    })
  })
})
