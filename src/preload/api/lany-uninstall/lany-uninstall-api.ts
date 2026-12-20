import type {
  LanyUninstallCommitPlanResult,
  LanyUninstallFinishAction,
  LanyUninstallPlan,
  LanyUninstallRunStepArgs,
  LanyUninstallStep
} from '../../../shared/uninstall/lany-uninstall-types'

export type LanyUninstallApi = {
  /** Reopening Settings replays the result of a completed cleanup. */
  getPlan: () => Promise<LanyUninstallPlan & { completed?: true }>
  /** Revalidate and run the entire confirmed plan, or ask to reconfirm. */
  commitPlan: (
    planId: string,
    onProgress: (plan: LanyUninstallPlan, step: LanyUninstallStep) => void
  ) => Promise<LanyUninstallCommitPlanResult>
  /** Runs one step and returns the whole plan with that step's entries updated. */
  runStep: (
    args: LanyUninstallRunStepArgs & { planId: string }
  ) => Promise<LanyUninstallCommitPlanResult>
  finish: (action: LanyUninstallFinishAction, planId: string) => Promise<LanyUninstallPlan | null>
}
