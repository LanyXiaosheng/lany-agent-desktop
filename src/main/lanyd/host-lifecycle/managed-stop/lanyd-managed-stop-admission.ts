import type { LanydManagedStopRequest } from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import { persistLanydDaemonRetirementRecord } from './lanyd-completed-stop-receipt'
import type { LanydDaemonRetirement } from '../../daemon/lanyd-daemon-retirement'
import { stopLanydAutomationScheduler } from '../../host-runtime/lanyd-automations'
import { holdLanydTerminalAdmissionUntilExit } from './lanyd-stop-terminal-admission'
import { markHostShuttingDown } from '../../../startup/quit/host-shutdown-state'

// Keep daemon imports lazy so entry loading cannot initialize native code.
async function retireLazily(signal?: AbortSignal): Promise<LanydDaemonRetirement> {
  const { retireLanydDaemonIfIdle } = await import('../../daemon/lanyd-daemon-retirement')
  return retireLanydDaemonIfIdle(signal ? { signal } : {})
}

/** Record managed-stop outcomes without vetoing the stop. */
export async function prepareLanydManagedStop(
  request: LanydManagedStopRequest,
  retire: (signal?: AbortSignal) => Promise<LanydDaemonRetirement> = retireLazily,
  stopAutomations: () => void = stopLanydAutomationScheduler,
  holdTerminalAdmission: () => void = holdLanydTerminalAdmissionUntilExit,
  signal?: AbortSignal
): Promise<void> {
  // Shutting down from here, before the drain, so nothing gated on it starts during retirement.
  markHostShuttingDown()
  // Fence spawns before potentially slow daemon retirement.
  holdTerminalAdmission()
  // Stop dispatch before census so new runs cannot race shutdown.
  stopAutomations()
  if (!request.retireIdleDaemon || signal?.aborted) {
    return
  }
  const outcome = await retire(signal).catch((error: unknown): LanydDaemonRetirement => ({
    retirement: 'unverifiable',
    liveSessions: null,
    reason: `Retirement failed: ${error instanceof Error ? error.message : String(error)}`
  }))
  // Late completion after the bounded prepare budget elapsed must not write stale receipts.
  if (signal?.aborted) {
    return
  }
  try {
    persistLanydDaemonRetirementRecord(request, outcome)
  } catch (error) {
    // Missing retirement records remain unverifiable to the completion reader.
    console.error('[lanyd] could not record daemon retirement:', error)
  }
}
