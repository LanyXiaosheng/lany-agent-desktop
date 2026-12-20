import { isAgentSessionId } from './agent-session-id'
import { isTerminalHandle } from '../../terminal/terminal-handle-prefix'
import { LANY_SESSION_ADDRESS_PREFIX } from './lany-session-address-prefix'

/** Lany Agent-minted structured session identity (record id/LANY_AGENT_SESSION_ID), never provider identity. Orchestration stores bare lineage-root ids after /clear,
 * not live replacement ids; derive mail spelling lany_session_id:<id> alongside run:/dispatch: addresses.
 * Resolve execution location from records. PTYs have no id today; never use pane keys because later agents inherit panes. */

declare const lanySessionIdBrand: unique symbol
declare const lanySessionAddressBrand: unique symbol

/** A bare Lany Agent session id; only `isLanySessionId` and `parseLanySessionAddress` produce one. */
export type LanySessionId = string & { readonly [lanySessionIdBrand]: true }
/** An `lany_session_id:<id>` mail address; only `formatLanySessionAddress` produces one. */
export type LanySessionAddress = string & { readonly [lanySessionAddressBrand]: true }

export function isLanySessionId(id: string): id is LanySessionId {
  return isAgentSessionId(id) && !isTerminalHandle(id)
}

/** A plain random UUID; the agent is on the record, never in the ID. */
export function createLanySessionId(randomUuid: () => string): LanySessionId {
  const id = randomUuid()
  // Always true for a UUID; the check brands the id without a type assertion.
  if (!isLanySessionId(id)) {
    throw new Error(`Not a Lany Agent session id: ${id}`)
  }
  return id
}

export function formatLanySessionAddress(lanySessionId: LanySessionId): LanySessionAddress {
  const address = `${LANY_SESSION_ADDRESS_PREFIX}${lanySessionId}`
  // Always true for a checked id; the check brands the address without a type assertion.
  if (!isLanySessionAddress(address)) {
    throw new Error(`Not a Lany Agent session id: ${lanySessionId}`)
  }
  return address
}

/** The bare Lany Agent session id of an `lany_session_id:<id>` address; anything else reads as null. */
export function parseLanySessionAddress(address: string | null | undefined): LanySessionId | null {
  if (!address?.startsWith(LANY_SESSION_ADDRESS_PREFIX)) {
    return null
  }
  const id = address.slice(LANY_SESSION_ADDRESS_PREFIX.length)
  return isLanySessionId(id) ? id : null
}

function isLanySessionAddress(address: string): address is LanySessionAddress {
  return parseLanySessionAddress(address) !== null
}
