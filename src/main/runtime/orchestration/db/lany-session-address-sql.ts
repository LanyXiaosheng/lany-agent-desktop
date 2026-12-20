import { LANY_SESSION_ADDRESS_PREFIX } from '../../../../shared/agent-session/identity/lany-session-address-prefix'

/** Format bare ids as session addresses (NULL stays NULL); never strip addresses and risk matching handles or Runs. */
export function lanySessionAddressSql(lanySessionIdSql: string): string {
  return `('${LANY_SESSION_ADDRESS_PREFIX}' || ${lanySessionIdSql})`
}

/** The bare id a session address names, NULL for anything else; comparing ids lets the id index serve. */
export function lanySessionIdOfAddressSql(addressSql: string): string {
  return `(CASE WHEN substr(${addressSql}, 1, ${LANY_SESSION_ADDRESS_PREFIX.length}) = '${LANY_SESSION_ADDRESS_PREFIX}'
    THEN substr(${addressSql}, ${LANY_SESSION_ADDRESS_PREFIX.length + 1}) END)`
}
