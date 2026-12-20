import { lanySessionAddressSql } from '../lany-session-address-sql'
import type { LanySessionId } from '../../../../../shared/agent-session/identity/lany-session-address'
import type { RunRow } from '../orchestration-records'

type RunCoordinatorLanySessionFields = Pick<
  RunRow,
  'coordinator_lany_session_id' | 'coordinator_lany_session_id_generation' | 'consumer_generation'
>

/** Count a coordinator session id only at its stamped consumer generation; older writers bump generation without clearing it. */
export function currentRunCoordinatorLanySessionId(
  run: RunCoordinatorLanySessionFields
): LanySessionId | null {
  return run.coordinator_lany_session_id_generation === run.consumer_generation
    ? run.coordinator_lany_session_id
    : null
}

/** The same rule in SQL, for a `runs` row named `row` (a table name, alias, or `NEW`). */
export function currentRunCoordinatorLanySessionIdSql(row: string): string {
  return `(CASE WHEN ${row}.coordinator_lany_session_id_generation = ${row}.consumer_generation
    THEN ${row}.coordinator_lany_session_id END)`
}

/** The coordinator's `lany_session_id:<id>` address in SQL; NULL when it has no current Lany Agent session id. */
export function currentRunCoordinatorSessionAddressSql(row: string): string {
  return lanySessionAddressSql(currentRunCoordinatorLanySessionIdSql(row))
}
