import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { spawnWorkerThread } from '../../../worker-threads/worker-thread-spawn'
import type * as LanyJournalWorker from './session-scanner-lany-journal-worker'

let client: LanyJournalWorker.LanyJournalSqliteWorkerClient | null = null

/** Mock factory body: route the journal worker API to a real reader thread running the source entry. */
export function realLanyJournalWorker(actual: typeof LanyJournalWorker): typeof LanyJournalWorker {
  const require = createRequire(import.meta.url)
  const loader = require.resolve('tsx/cjs')
  const entry = resolve('src/main/foreign-sqlite-readers/foreign-sqlite-reader-entry.ts')
  const current = () => {
    client ??= new actual.LanyJournalSqliteWorkerClient({
      workerFactory: () =>
        spawnWorkerThread(`require(${JSON.stringify(loader)}); require(${JSON.stringify(entry)})`, {
          name: 'lany-foreign-sqlite-reader',
          eval: true,
          execArgv: ['--conditions=lany-source']
        })
    })
    return client
  }
  return {
    ...actual,
    getLanyJournalSqliteClient: async () => current(),
    discoverLanyJournalRowsViaWorker: (args) => current().discover(args),
    parseLanyJournalSessionViaWorker: (args) => current().parse(args),
    captureLanyJournalSessionViaWorker: (args) => current().capture(args)
  }
}

export function disposeRealLanyJournalWorker(): void {
  client?.dispose()
  client = null
}
