import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  LANY_UNINSTALL_STEPS,
  type LanyUninstallFinishAction,
  type LanyUninstallPlan,
  type LanyUninstallRunStepArgs,
  type LanyUninstallStep
} from '../../../../../../shared/uninstall/lany-uninstall-types'
import {
  getLanyUninstallStepStates,
  markLanyUninstallStepFailed
} from '../../../../../../shared/uninstall/lany-uninstall-steps'
import { useMountedRef } from '@/hooks/useMountedRef'
import { translate } from '@/i18n/i18n'
import { mergeLanyUninstallStepResult } from './lany-uninstall-plan-state'

export type LanyUninstallPhase = 'idle' | 'reconfirm' | 'running' | 'done'

function reviewPhase(plan: LanyUninstallPlan): LanyUninstallPhase {
  const hasResults = LANY_UNINSTALL_STEPS.some((step) =>
    getLanyUninstallStepStates(plan, step).some(
      (state) => state === 'removed' || state === 'error' || state === 'kept-shared'
    )
  )
  return hasResults ? 'reconfirm' : 'idle'
}

export type LanyUninstallModel = {
  plan: LanyUninstallPlan | null
  loadFailed: boolean
  phase: LanyUninstallPhase
  runningStep: LanyUninstallStep | null
  /** `step` or `step:id` keys with a retry in flight. */
  retrying: ReadonlySet<string>
  start: () => void
  retry: (args: LanyUninstallRunStepArgs) => void
  reload: () => void
  finish: (action: LanyUninstallFinishAction) => void
}

export function lanyUninstallRetryKey(step: LanyUninstallStep, id?: string): string {
  return id ? `${step}:${id}` : step
}

const failureDetail = (): string =>
  translate('settings.uninstall.stepFailed', 'Lany Agent could not finish this step.')

/** Main owns cleanup through Settings unmounts. This view observes progress and submits retries. */
export function useLanyUninstall(): LanyUninstallModel {
  const mountedRef = useMountedRef()
  const [plan, setPlan] = useState<LanyUninstallPlan | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [phase, setPhase] = useState<LanyUninstallPhase>('idle')
  const [runningStep, setRunningStep] = useState<LanyUninstallStep | null>(null)
  const [retrying, setRetrying] = useState<ReadonlySet<string>>(() => new Set())
  const loadGeneration = useRef(0)
  const planRef = useRef<LanyUninstallPlan | null>(null)

  const applyPlan = useCallback((next: LanyUninstallPlan): void => {
    planRef.current = next
    setPlan(next)
  }, [])

  const review = useCallback(
    (next: LanyUninstallPlan) => {
      applyPlan(next)
      setRunningStep(null)
      setRetrying(new Set())
      setPhase(reviewPhase(next))
      toast.info(
        translate(
          'settings.uninstall.planChanged',
          'The uninstall plan changed. Review it and confirm again.'
        )
      )
    },
    [applyPlan]
  )

  const reload = useCallback((): void => {
    const generation = ++loadGeneration.current
    setLoadFailed(false)
    window.api.lanyUninstall.getPlan().then(
      (next) => {
        if (mountedRef.current && generation === loadGeneration.current) {
          applyPlan(next)
          setPhase(next.completed ? 'done' : reviewPhase(next))
        }
      },
      (error) => {
        console.error('[uninstall] failed to read the uninstall plan:', error)
        if (mountedRef.current && generation === loadGeneration.current) {
          setLoadFailed(true)
        }
      }
    )
  }, [applyPlan, mountedRef])

  useEffect(() => {
    reload()
  }, [reload])

  const start = useCallback((): void => {
    const planId = plan?.planId
    if (!planId || (phase !== 'idle' && phase !== 'reconfirm')) {
      return
    }
    loadGeneration.current += 1
    setPhase('running')
    void (async () => {
      let committed: Awaited<ReturnType<typeof window.api.lanyUninstall.commitPlan>>
      try {
        committed = await window.api.lanyUninstall.commitPlan(planId, (next, step) => {
          if (mountedRef.current) {
            applyPlan(next)
            setRunningStep(step)
          }
        })
      } catch (error) {
        console.error('[uninstall] failed to validate uninstall plan:', error)
        if (mountedRef.current) {
          setRunningStep(null)
          toast.error(failureDetail())
          setLoadFailed(true)
          setPhase(reviewPhase(plan))
        }
        return
      }
      if (!mountedRef.current) {
        return
      }
      if (committed.status === 'reconfirm') {
        review(committed.plan)
        return
      }
      applyPlan(committed.plan)
      setRunningStep(null)
      setPhase('done')
    })()
  }, [applyPlan, mountedRef, phase, plan, review])

  const retry = useCallback(
    (args: LanyUninstallRunStepArgs): void => {
      const planId = plan?.planId
      if (!planId || phase !== 'done') {
        return
      }
      const keys = args.only?.map((id) => lanyUninstallRetryKey(args.step, id)) ?? [
        lanyUninstallRetryKey(args.step)
      ]
      setRetrying((prev) => new Set([...prev, ...keys]))
      const fold = (update: (current: LanyUninstallPlan) => LanyUninstallPlan): void => {
        if (mountedRef.current && planRef.current?.planId === planId) {
          // Into the latest plan, since retries can finish out of order.
          applyPlan(update(planRef.current))
        }
      }
      window.api.lanyUninstall
        .runStep({ ...args, planId })
        .then(
          (next) => {
            if (!mountedRef.current || planRef.current?.planId !== planId) {
              return
            }
            if (next.status === 'reconfirm') {
              review(next.plan)
              return
            }
            fold((current) => mergeLanyUninstallStepResult(current, next.plan, args))
          },
          (error) => {
            console.error(`[uninstall] retry of ${args.step} failed:`, error)
            fold((current) => markLanyUninstallStepFailed(current, args, failureDetail()))
          }
        )
        .finally(() => {
          if (mountedRef.current) {
            setRetrying((prev) => new Set([...prev].filter((key) => !keys.includes(key))))
          }
        })
    },
    [applyPlan, mountedRef, phase, plan, review]
  )

  const finish = useCallback(
    (action: LanyUninstallFinishAction): void => {
      const planId = plan?.planId
      if (!planId || phase !== 'done') {
        return
      }
      window.api.lanyUninstall
        .finish(action, planId)
        .then((updated) => {
          if (!updated || !mountedRef.current || planRef.current?.planId !== planId) {
            return
          }
          if (updated.planId === planId) {
            applyPlan(updated)
          } else {
            review(updated)
          }
        })
        .catch((error) => {
          console.error(`[uninstall] finish(${action}) failed:`, error)
          toast.error(translate('settings.uninstall.finishFailed', 'Lany Agent could not do that.'))
        })
    },
    [applyPlan, mountedRef, phase, plan, review]
  )

  return { plan, loadFailed, phase, runningStep, retrying, start, retry, reload, finish }
}
