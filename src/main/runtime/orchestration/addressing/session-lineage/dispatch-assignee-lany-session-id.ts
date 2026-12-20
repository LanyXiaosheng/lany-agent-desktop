import {
  parseLanySessionAddress,
  type LanySessionId
} from '../../../../../shared/agent-session/identity/lany-session-address'
import { structuredWorkerLanySessionIdForIncarnation } from '../../terminal-authority/structured-sessions/structured-worker-identity'
import { canonicalLanySessionId } from './canonical-lany-session-id'

/** Resolve structured incarnations or chat addresses to bare session ids; PTYs have none. */
export function dispatchAssigneeLanySessionId(assignee: {
  handle: string
  processIncarnation: string | null | undefined
}): LanySessionId | null {
  const lanySessionId =
    structuredWorkerLanySessionIdForIncarnation(assignee.processIncarnation) ??
    parseLanySessionAddress(assignee.handle)
  return lanySessionId === null ? null : canonicalLanySessionId(lanySessionId)
}
