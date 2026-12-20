import type { Store } from '../../loading-store/store'
import {
  listLanydMigrationSourceCutovers,
  setLanydMigrationJournalChangeListener
} from '../cutover-journals/lanyd-migration-cutover-journal'

export function installLanydMigrationScrollbackRetention(
  userDataPath: string,
  store: Pick<Store, 'syncLanydMigrationScrollbackRetention'>
): void {
  const sync = (path: string): void => {
    try {
      // Retain bytes until durable commit/abort; closed tabs must still upload on retry.
      const pending = listLanydMigrationSourceCutovers(path).filter(
        (cutover) => cutover.phase === 'source-fenced' || cutover.phase === 'destination-staged'
      )
      store.syncLanydMigrationScrollbackRetention(pending.map((cutover) => cutover.manifest))
    } catch (error) {
      // An unreadable journal keeps whatever is held; releasing on a guess could lose bytes.
      console.warn('[lanyd-migration] Could not sync scrollback retention:', error)
    }
  }
  setLanydMigrationJournalChangeListener(sync)
  sync(userDataPath)
}
