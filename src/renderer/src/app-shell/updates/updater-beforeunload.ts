import {
  LANY_APP_RESTART_ABORTED_EVENT,
  LANY_APP_RESTART_STARTED_EVENT,
  LANY_UPDATER_QUIT_AND_INSTALL_ABORTED_EVENT,
  LANY_UPDATER_QUIT_AND_INSTALL_STARTED_EVENT
} from '../../../../shared/updater/updater-renderer-events'
import { LANY_RENDERER_SHUTDOWN_CHECKPOINT_ABORTED_EVENT } from '../../../../shared/app-lifecycle/shutdown/renderer-shutdown-events'

let intentionalAppRestartInProgress = false

export function isIntentionalAppRestartInProgress(): boolean {
  return intentionalAppRestartInProgress
}

export function registerUpdaterBeforeUnloadBypass(): () => void {
  const markInProgress = (): void => {
    intentionalAppRestartInProgress = true
  }
  const clearInProgress = (): void => {
    intentionalAppRestartInProgress = false
  }

  window.addEventListener(LANY_UPDATER_QUIT_AND_INSTALL_STARTED_EVENT, markInProgress)
  window.addEventListener(LANY_UPDATER_QUIT_AND_INSTALL_ABORTED_EVENT, clearInProgress)
  window.addEventListener(LANY_APP_RESTART_STARTED_EVENT, markInProgress)
  window.addEventListener(LANY_APP_RESTART_ABORTED_EVENT, clearInProgress)
  window.addEventListener(LANY_RENDERER_SHUTDOWN_CHECKPOINT_ABORTED_EVENT, clearInProgress)

  return () => {
    window.removeEventListener(LANY_UPDATER_QUIT_AND_INSTALL_STARTED_EVENT, markInProgress)
    window.removeEventListener(LANY_UPDATER_QUIT_AND_INSTALL_ABORTED_EVENT, clearInProgress)
    window.removeEventListener(LANY_APP_RESTART_STARTED_EVENT, markInProgress)
    window.removeEventListener(LANY_APP_RESTART_ABORTED_EVENT, clearInProgress)
    window.removeEventListener(LANY_RENDERER_SHUTDOWN_CHECKPOINT_ABORTED_EVENT, clearInProgress)
    // HMR can re-register listeners; cleanup must reset the flag so failed restarts cannot suppress later unsaved-change prompts.
    intentionalAppRestartInProgress = false
  }
}
