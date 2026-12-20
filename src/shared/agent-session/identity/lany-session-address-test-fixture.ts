import { isLanySessionId, type LanySessionId } from './lany-session-address'

/** A literal Lany Agent session id for a test, checked by the same predicate production uses. */
export function testLanySessionId(id: string): LanySessionId {
  if (!isLanySessionId(id)) {
    throw new Error(`Not a Lany Agent session id: ${id}`)
  }
  return id
}
