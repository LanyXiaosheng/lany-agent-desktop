// Keep imports dependency-free for short-lived stop-completion commands.
export const LANYD_SHUTDOWN_DEADLINE_MS = 15_000
export const LANYD_DAEMON_RETIREMENT_TIMEOUT_MS = 5_000
export const LANYD_MANAGED_STOP_PREPARE_DEADLINE_MS = 2 * LANYD_DAEMON_RETIREMENT_TIMEOUT_MS

export const LANYD_STOP_COMPLETION_POLL_MS = 250
// Retirement precedes the shutdown deadline; budget for both plus polling slack.
export const LANYD_STOP_COMPLETION_BUDGET_MS =
  LANYD_MANAGED_STOP_PREPARE_DEADLINE_MS + LANYD_SHUTDOWN_DEADLINE_MS + 5_000
export const LANYD_STOP_COMPLETION_POLL_ATTEMPTS = Math.ceil(
  LANYD_STOP_COMPLETION_BUDGET_MS / LANYD_STOP_COMPLETION_POLL_MS
)
