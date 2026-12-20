import { ipcRenderer } from 'electron'
import type {
  LanyUninstallCommitPlanResult,
  LanyUninstallFinishAction,
  LanyUninstallPlan,
  LanyUninstallRunStepArgs,
  LanyUninstallStep
} from '../../../shared/uninstall/lany-uninstall-types'
import type { PreloadApi } from '../../api-types'

export const lanyUninstallApi = {
  getPlan: (): Promise<LanyUninstallPlan> => ipcRenderer.invoke('lanyUninstall:getPlan'),
  commitPlan: async (planId, onProgress): Promise<LanyUninstallCommitPlanResult> => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      plan: LanyUninstallPlan,
      step: LanyUninstallStep
    ): void => {
      if (plan.planId === planId) {
        onProgress(plan, step)
      }
    }
    ipcRenderer.on('lanyUninstall:progress', listener)
    try {
      return await ipcRenderer.invoke('lanyUninstall:commitPlan', planId)
    } finally {
      ipcRenderer.removeListener('lanyUninstall:progress', listener)
    }
  },
  runStep: (
    args: LanyUninstallRunStepArgs & { planId: string }
  ): Promise<LanyUninstallCommitPlanResult> => ipcRenderer.invoke('lanyUninstall:runStep', args),
  finish: (action: LanyUninstallFinishAction, planId: string): Promise<LanyUninstallPlan | null> =>
    ipcRenderer.invoke('lanyUninstall:finish', action, planId)
} satisfies PreloadApi['lanyUninstall']
