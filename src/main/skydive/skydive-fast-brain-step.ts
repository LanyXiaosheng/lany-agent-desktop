import { randomUUID } from 'node:crypto'
import type { DiveMode } from '../../shared/skydive/skydive-types'
import { describeFastBrainPlan, dispatchPlannedAction } from './skydive-action-dispatch'
import type { DiveExecutionHost } from './skydive-execution-host'
import { planNextDiveAction } from './skydive-fast-brain'
import {
  isBackgroundUnavailableError,
  readStepObservation,
  sleepWithAbort,
  verificationFeedback
} from './skydive-step-observation'
import {
  resolveElementScreenRect,
  resolveNormalizedScreenBox,
  type DiveWindowRect
} from './skydive-target-resolver'

const MAX_ACT_STEPS = 10

/** Run a bounded Observe -> Plan -> Act -> Verify loop with elementFrames precision and self-correction. */
export async function runFastBrainStep(
  host: DiveExecutionHost,
  input: {
    prompt: string
    mode: DiveMode
    targetApp: string
    windowId?: number | null
    windowTitle: string
    windowRect: DiveWindowRect
    startedAt: number
    signal: AbortSignal
    forceForeground?: boolean
    initialHistory?: string[]
  }
): Promise<void> {
  const stepHistory = [...(input.initialHistory ?? [])]
  let activeApp = input.targetApp
  let activeWindowId = input.windowId ?? null
  let activeTitle = input.windowTitle
  let activeRect = input.windowRect
  const allowForeground = input.forceForeground === true || host.getActDelivery() === 'foreground'
  let consecutiveNoops = 0

  for (let step = stepHistory.length + 1; step <= MAX_ACT_STEPS; step += 1) {
    input.signal.throwIfAborted()
    const traceId = randomUUID()
    const stepStarted = Date.now()
    host.setPhase('thinking', `第 ${step} 步 · 正在观察 ${activeApp}…`)

    const obs = await readStepObservation(
      activeApp,
      activeWindowId,
      activeTitle,
      activeRect,
      step > 1
    )
    input.signal.throwIfAborted()
    activeWindowId = obs.windowId ?? activeWindowId
    activeTitle = obs.windowTitle
    activeRect = obs.windowRect
    host.setTargetApp(activeApp, activeTitle, activeWindowId)
    host.setTargetRect(activeRect)

    const plan = await planNextDiveAction({
      onModel: (status) => {
        const shortName = status.model?.split('/').pop() ?? '自动模型'
        host.setPhase(
          'thinking',
          `第 ${step} 步 · ${status.providerLabel || '规划中'} (${shortName})`
        )
      },
      prompt: input.prompt,
      mode: input.mode,
      appName: activeApp,
      windowTitle: activeTitle,
      windowSize: { width: activeRect.width, height: activeRect.height },
      treeText: obs.treeText,
      stepHistory,
      screenshotBase64: obs.screenshotBase64,
      screenshotFormat: obs.screenshotFormat,
      signal: input.signal
    })
    input.signal.throwIfAborted()

    if (!plan) {
      host.setPhase('idle', '模型未返回可执行动作，可点击「带图派单」交由主 Agent 处理')
      return
    }
    if (plan.action === 'handoff') {
      await host.handoffToAgent(plan.prompt, activeApp)
      return
    }
    if (plan.action === 'done') {
      host.upsertStep({
        id: traceId,
        step,
        action: 'done',
        summary: plan.message,
        status: 'ok',
        durationMs: Date.now() - stepStarted
      })
      host.setPhase('idle', plan.message)
      return
    }
    if (plan.action === 'guide' || input.mode === 'guide') {
      const targetRect =
        (plan.action === 'guide' &&
          (resolveElementScreenRect(activeRect, obs.elementFrames, plan.elementIndex) ??
            (plan.normBox ? resolveNormalizedScreenBox(activeRect, plan.normBox) : null))) ||
        activeRect
      const label = 'label' in plan ? plan.label : input.prompt
      host.showGuide(targetRect, label, plan.reason)
      host.upsertStep({
        id: traceId,
        step,
        action: 'guide',
        summary: `标出「${label}」：${plan.reason}`,
        status: 'ok',
        durationMs: Date.now() - stepStarted
      })
      host.pushAudit({
        mode: 'guide',
        prompt: input.prompt,
        engine: 'fast-brain',
        targetApp: activeApp,
        actionSummary: `精准指引：${label}`,
        status: 'ok',
        durationMs: Date.now() - input.startedAt
      })
      host.setPhase('guiding', plan.reason)
      return
    }

    if (plan.action === 'wait') {
      host.upsertStep({
        id: traceId,
        step,
        action: 'wait',
        summary: plan.reason,
        status: 'running'
      })
      await sleepWithAbort(plan.ms, input.signal)
      host.upsertStep({
        id: traceId,
        step,
        action: 'wait',
        summary: plan.reason,
        status: 'ok',
        durationMs: Date.now() - stepStarted
      })
      stepHistory.push(`wait(${plan.ms}ms): ${plan.reason}`)
      continue
    }

    const summary = describeFastBrainPlan(plan)
    host.upsertStep({ id: traceId, step, action: plan.action, summary, status: 'running' })

    try {
      const outcome = await dispatchPlannedAction(host, {
        plan,
        obs,
        activeApp,
        activeWindowId,
        activeRect,
        allowForeground,
        prompt: input.prompt,
        mode: input.mode,
        startedAt: input.startedAt,
        onLaunched: (name) => {
          activeApp = name
          activeWindowId = null
          host.setTargetApp(name)
        }
      })
      if (outcome.status === 'awaiting-approval') {
        host.upsertStep({ id: traceId, step, action: plan.action, summary, status: 'blocked' })
        return
      }
      const feedback = verificationFeedback(outcome.value)
      host.upsertStep({
        id: traceId,
        step,
        action: plan.action,
        summary,
        status: feedback.noop ? 'retrying' : 'ok',
        verification: feedback.tag,
        durationMs: Date.now() - stepStarted
      })
      stepHistory.push(feedback.note ? `${summary} -> ${feedback.note}` : summary)
      consecutiveNoops = feedback.noop ? consecutiveNoops + 1 : 0
      if (consecutiveNoops >= 2) {
        host.setPhase('paused', `连续两步未触发界面变化，已暂停（最后动作：${summary}）`)
        return
      }
      await sleepWithAbort(plan.action === 'launchApp' ? 420 : 260, input.signal)
    } catch (error) {
      if (!allowForeground && isBackgroundUnavailableError(error)) {
        host.upsertStep({
          id: traceId,
          step,
          action: plan.action,
          summary,
          status: 'blocked',
          verification: '需切前台'
        })
        host.requestForegroundUpgrade(
          {
            id: randomUUID(),
            targetApp: activeApp,
            actionSummary: summary,
            reason: '该控件（如弹出菜单或被遮挡窗口）无法后台静默触发，需短暂切到前台完成',
            createdAtMs: Date.now()
          },
          async () => {
            await runFastBrainStep(host, {
              ...input,
              targetApp: activeApp,
              windowId: activeWindowId,
              windowTitle: activeTitle,
              windowRect: activeRect,
              forceForeground: true,
              initialHistory: stepHistory
            })
          }
        )
        return
      }
      host.upsertStep({
        id: traceId,
        step,
        action: plan.action,
        summary,
        status: 'error',
        durationMs: Date.now() - stepStarted
      })
      throw error
    }
  }

  host.setPhase('idle', `已完成 ${stepHistory.length} 步操作`)
}
