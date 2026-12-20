import { errorMessage } from '../../../shared/errors/error-message'
import {
  LanydPreflightUnansweredError,
  preflightInstalledLanyd
} from '../install/lanyd-remote-preflight'

type LanydCandidatePreflightFailure = {
  // A failed preflight is remembered as host incompatibility; an unanswered one is retried next connect.
  code: 'lanyd_candidate_preflight_failed' | 'lanyd_candidate_preflight_unanswered'
  failure: string
}

/** Preflight before any stop; asked to, the candidate also names the daemon generations under the served data root. */
export async function preflightLanydCandidate(
  options: Omit<Parameters<typeof preflightInstalledLanyd>[0], 'probeDaemonsUnder'> & {
    userDataDir: string
  },
  probeDaemons: boolean
): Promise<
  { hostDaemonProtocols: readonly number[] | undefined } | LanydCandidatePreflightFailure
> {
  try {
    const answer = await preflightInstalledLanyd({
      ...options,
      ...(probeDaemons ? { probeDaemonsUnder: options.userDataDir } : {})
    })
    return { hostDaemonProtocols: answer.liveDaemonProtocols ?? undefined }
  } catch (error) {
    options.signal?.throwIfAborted()
    return {
      code:
        error instanceof LanydPreflightUnansweredError
          ? 'lanyd_candidate_preflight_unanswered'
          : 'lanyd_candidate_preflight_failed',
      failure: `Candidate profile preflight failed; the incumbent was not stopped: ${errorMessage(error)}`
    }
  }
}
