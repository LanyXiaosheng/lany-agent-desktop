import { OrcadWindowsLaunchFailedError } from '../install/lanyd-remote-launch-windows'
import { OrcadLaunchReadinessError } from './lanyd-active-readiness'

/** A launch that ended a run: it never became ready, or the host reported it could not start. */
export function isOrcadLaunchFailure(error: unknown): error is Error {
  return (
    error instanceof OrcadLaunchReadinessError || error instanceof OrcadWindowsLaunchFailedError
  )
}

/** Only a readiness failure had a running lanyd, whose death the next lanyd will report. */
export function orcadLaunchFailureRanProcess(error: Error): boolean {
  return error instanceof OrcadLaunchReadinessError
}
