import { expect, it } from 'vitest'
import type { AiVaultScanIssue } from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { inProcessWorker } from '../../../worker-threads/in-process-worker.test-fixture'
import type { LanyJournalSqliteRequest } from './lany-journal-sqlite-protocol'
import { LanyJournalSqliteWorkerClient } from './session-scanner-lany-journal-worker'

const dbPath = '/state/lany-journal.sqlite'

async function discoverIssues(
  workerFactory: ConstructorParameters<typeof LanyJournalSqliteWorkerClient>[0]['workerFactory']
): Promise<AiVaultScanIssue[]> {
  const client = new LanyJournalSqliteWorkerClient({ workerFactory, log: () => {} })
  const issues: AiVaultScanIssue[] = []
  try {
    expect(await client.discover({ dbPath, issues })).toEqual([])
  } finally {
    client.dispose()
  }
  return issues
}

// kind 'scope' + the db path keep the journal's indexed sessions from being evicted on a failed read.
it('reports a journal worker that cannot start under the Lany Agent journal code, scoped to the database', async () => {
  const issues = await discoverIssues(() => {
    throw new Error('spawn refused')
  })
  expect(issues).toHaveLength(1)
  expect(issues[0]).toMatchObject({
    agent: 'devin',
    kind: 'scope',
    path: dbPath,
    messageCode: 'lanyJournalScannerUnavailable'
  })
  expect(issues[0].messageDetail).toBeUndefined()
})

it('reports a failed journal discover under the Lany Agent journal code with the verbatim detail', async () => {
  const issues = await discoverIssues(
    inProcessWorker((request: LanyJournalSqliteRequest) => ({
      id: request.id,
      ok: true,
      kind: 'lanyJournalParse',
      value: null
    })).factory
  )
  expect(issues).toHaveLength(1)
  expect(issues[0]).toMatchObject({
    agent: 'devin',
    kind: 'scope',
    path: dbPath,
    messageCode: 'lanyJournalScanIncomplete',
    messageDetail: 'Unexpected Lany Agent journal discover response.'
  })
})
