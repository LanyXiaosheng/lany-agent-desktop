import type { z } from 'zod'
import { defineMethod } from '../../core'
import type { LanyRuntimeService } from '../../../lany-runtime'
import {
  LANYD_TERMINAL_CENSUS_METHOD,
  LanydTerminalCensusParamsSchema,
  type LanydTerminalCensus
} from '../../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-terminal-census'
import { getStructuredAgentSessionHost } from '../../../../native-chat/agent-session-wire/host/structured-agent-session-registry'

const UNVERIFIABLE: LanydTerminalCensus = {
  liveSessions: null,
  startedSinceActivation: null,
  daemonProtocolVersion: null
}

export const LANYD_TERMINAL_CENSUS_METHODS = [
  defineMethod({
    name: LANYD_TERMINAL_CENSUS_METHOD,
    permission: 'host-admin',
    share: 'not-shared',
    params: LanydTerminalCensusParamsSchema,
    handler: async (params, { runtime }) => {
      if (params.closeAdmissionForMs === undefined) {
        return withChatSessions(await countTerminals(params, runtime))
      }
      // Before counting: a terminal admitted after the count would die with the stop, uncounted.
      const drained = await runtime.terminalUpdateAdmission.closeAndCount(
        { durationMs: params.closeAdmissionForMs, fenceId: params.admissionFenceId },
        async () => withChatSessions(await countTerminals(params, runtime))
      )
      return drained.settled
        ? { ...drained.value, admissionClosedUntil: drained.closedUntil }
        : { ...UNVERIFIABLE, inProcessSessions: null, admissionClosedUntil: drained.closedUntil }
    }
  })
]

/** Chats are not terminals, but their providers run inside lanyd and end with its stop. */
function withChatSessions(census: LanydTerminalCensus): LanydTerminalCensus {
  let chatSessions: number | null
  try {
    chatSessions = getStructuredAgentSessionHost()?.chatSessionCount() ?? 0
  } catch {
    chatSessions = null
  }
  return { ...census, chatSessions }
}

async function countTerminals(
  params: z.infer<typeof LanydTerminalCensusParamsSchema>,
  runtime: Pick<LanyRuntimeService, 'releaseFinishedAutomationRunTerminals'>
): Promise<LanydTerminalCensus> {
  // Import lazily: daemon modules install xterm's global window and must not contaminate every dispatcher process.
  const { collectLanydTerminalCensus } =
    await import('../../../../lanyd/diagnostics/lanyd-terminal-census')
  if (!params.releaseFinishedAutomationTerminals) {
    return collectLanydTerminalCensus(params.activatedAt)
  }
  const before = await collectLanydTerminalCensus(params.activatedAt)
  const released = await runtime.releaseFinishedAutomationRunTerminals()
  return settledCensus(
    () => collectLanydTerminalCensus(params.activatedAt),
    before.liveSessions === null ? null : before.liveSessions - released
  )
}

/** Closed sessions leave the daemon a moment after the close; wait briefly for the count to drop. */
async function settledCensus(
  collect: () => Promise<LanydTerminalCensus>,
  expectedAtMost: number | null
): Promise<LanydTerminalCensus> {
  let census = await collect()
  for (let attempt = 0; attempt < 15 && expectedAtMost !== null; attempt += 1) {
    if (census.liveSessions === null || census.liveSessions <= expectedAtMost) {
      break
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
    census = await collect()
  }
  return census
}
