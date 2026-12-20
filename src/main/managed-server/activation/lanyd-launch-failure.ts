import { LanydWindowsLaunchFailedError } from '../install/lanyd-remote-launch-windows'
import { LanydLaunchReadinessError } from './lanyd-active-readiness'

/** A launch that ended a run: it never became ready, or the host reported it could not start. */
export function isLanydLaunchFailure(error: unknown): error is Error {
  return (
    error instanceof LanydLaunchReadinessError || error instanceof LanydWindowsLaunchFailedError
  )
}

/** Only a readiness failure had a running lanyd, whose death the next lanyd will report. */
export function lanydLaunchFailureRanProcess(error: Error): boolean {
  return error instanceof LanydLaunchReadinessError
}
