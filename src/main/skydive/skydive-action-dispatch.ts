import type { ComputerActionResult } from '../../shared/computer/computer-use-runtime-types'
import type { DiveMode } from '../../shared/skydive/skydive-types'
import { callComputerSidecarAction } from '../computer/sidecar-transport/sidecar-client'
import type { FastBrainPlan } from './skydive-fast-brain'
import type { DiveExecutionHost } from './skydive-execution-host'
import { launchDiveApp, runOrGateDiveAction, scrollLabels } from './skydive-executor'
import {
  resolveElementScreenRect,
  resolveNormalizedWindowPoint,
  type DiveWindowRect
} from './skydive-target-resolver'

export type StepObservation = {
  treeText: string
  windowId?: number | null
  windowTitle: string
  windowRect: DiveWindowRect
  elementFrames?: Record<string, [number, number, number, number]>
  screenshotBase64?: string
  screenshotFormat?: 'png' | 'jpeg'
}

export function describeFastBrainPlan(plan: FastBrainPlan): string {
  switch (plan.action) {
    case 'launchApp':
      return `打开 ${plan.app}`
    case 'click':
      return `点击「${plan.label}」`
    case 'setValue':
      return `设值「${plan.label}」`
    case 'pasteText':
      return `粘贴至「${plan.label}」`
    case 'typeText':
      return `输入至「${plan.label}」`
    case 'pressKey':
      return `按键 ${plan.key}`
    case 'hotkey':
      return `快捷键 ${plan.key}`
    case 'scroll':
      return scrollLabels[plan.direction]
    case 'drag':
      return `拖拽「${plan.label}」`
    default:
      return plan.action
  }
}

export async function dispatchPlannedAction(
  host: DiveExecutionHost,
  ctx: {
    plan: FastBrainPlan
    obs: StepObservation
    activeApp: string
    activeWindowId: number | null
    activeRect: DiveWindowRect
    allowForeground: boolean
    prompt: string
    mode: DiveMode
    startedAt: number
    onLaunched: (name: string) => void
  }
): Promise<
  { status: 'executed'; value: ComputerActionResult | void } | { status: 'awaiting-approval' }
> {
  const { plan, activeApp, activeWindowId, activeRect, allowForeground } = ctx
  const targetParams = {
    app: activeApp,
    ...(activeWindowId != null ? { windowId: activeWindowId } : {}),
    ...(allowForeground ? { restoreWindow: true } : {})
  }
  const baseGate = {
    targetApp: activeApp,
    prompt: ctx.prompt,
    mode: ctx.mode,
    startedAt: ctx.startedAt,
    engine: 'fast-brain' as const,
    keepRunning: true,
    foreground: allowForeground
  }

  if (plan.action === 'launchApp') {
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'launchApp',
      targetApp: plan.app,
      targetLabel: `打开 ${plan.app}`,
      execute: async () => {
        const name = await launchDiveApp(plan.app, allowForeground)
        ctx.onLaunched(name)
      }
    })
  }

  if (plan.action === 'click') {
    let clickTarget: Record<string, unknown>
    let ripplePoint: { x: number; y: number } | null = null
    if (plan.elementIndex !== undefined) {
      clickTarget = { elementIndex: plan.elementIndex }
      const rect = resolveElementScreenRect(activeRect, ctx.obs.elementFrames, plan.elementIndex)
      if (rect) {
        ripplePoint = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
      }
    } else if (plan.normX !== undefined && plan.normY !== undefined) {
      const mapped = resolveNormalizedWindowPoint(activeRect, plan.normX, plan.normY)
      clickTarget = { x: mapped.localX, y: mapped.localY }
      ripplePoint = { x: mapped.screenX, y: mapped.screenY }
    } else {
      const localX = Math.round(plan.x ?? activeRect.width / 2)
      const localY = Math.round(plan.y ?? activeRect.height / 2)
      clickTarget = { x: localX, y: localY }
      ripplePoint = { x: (activeRect.x ?? 0) + localX, y: (activeRect.y ?? 0) + localY }
    }

    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'click',
      targetLabel: plan.label,
      execute: async () => {
        if (ripplePoint) {
          host.showClickRipple(ripplePoint, plan.label)
        }
        return await callComputerSidecarAction('click', {
          ...targetParams,
          ...clickTarget,
          ...(plan.clickCount ? { clickCount: plan.clickCount } : {}),
          ...(plan.mouseButton ? { mouseButton: plan.mouseButton } : {})
        })
      }
    })
  }

  if (plan.action === 'setValue') {
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'setValue',
      targetLabel: `${plan.label}: ${plan.value.slice(0, 18)}`,
      execute: async () =>
        await callComputerSidecarAction('setValue', {
          ...targetParams,
          elementIndex: plan.elementIndex,
          value: plan.value
        })
    })
  }

  if (plan.action === 'pasteText') {
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'pasteText',
      targetLabel: `${plan.label}: ${plan.text.slice(0, 18)}`,
      execute: async () => {
        if (plan.elementIndex !== undefined) {
          await callComputerSidecarAction('click', {
            ...targetParams,
            elementIndex: plan.elementIndex
          })
        }
        return await callComputerSidecarAction('pasteText', { ...targetParams, text: plan.text })
      }
    })
  }

  if (plan.action === 'typeText') {
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'typeText',
      targetLabel: `${plan.label}: ${plan.text.slice(0, 18)}`,
      execute: async () =>
        await callComputerSidecarAction('typeText', {
          ...targetParams,
          ...(plan.elementIndex !== undefined ? { elementIndex: plan.elementIndex } : {}),
          text: plan.text
        })
    })
  }

  if (plan.action === 'pressKey') {
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'pressKey',
      targetLabel: plan.key,
      execute: async () =>
        await callComputerSidecarAction('pressKey', { ...targetParams, key: plan.key })
    })
  }

  if (plan.action === 'hotkey') {
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'hotkey',
      targetLabel: plan.key,
      execute: async () =>
        await callComputerSidecarAction('hotkey', { ...targetParams, key: plan.key })
    })
  }

  if (plan.action === 'scroll') {
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'scroll',
      targetLabel: scrollLabels[plan.direction],
      execute: async () =>
        await callComputerSidecarAction('scroll', {
          ...targetParams,
          direction: plan.direction,
          ...(plan.pages ? { pages: plan.pages } : {}),
          ...(plan.elementIndex !== undefined
            ? { elementIndex: plan.elementIndex }
            : { x: Math.round(activeRect.width / 2), y: Math.round(activeRect.height / 2) })
        })
    })
  }

  if (plan.action === 'drag') {
    const dragCoords =
      plan.fromElementIndex !== undefined && plan.toElementIndex !== undefined
        ? { fromElementIndex: plan.fromElementIndex, toElementIndex: plan.toElementIndex }
        : (() => {
            const from = resolveNormalizedWindowPoint(
              activeRect,
              plan.fromNormX ?? 500,
              plan.fromNormY ?? 500
            )
            const to = resolveNormalizedWindowPoint(
              activeRect,
              plan.toNormX ?? 500,
              plan.toNormY ?? 500
            )
            return { fromX: from.localX, fromY: from.localY, toX: to.localX, toY: to.localY }
          })()
    return await runOrGateDiveAction(host, {
      ...baseGate,
      actionType: 'drag',
      targetLabel: plan.label,
      execute: async () =>
        await callComputerSidecarAction('drag', { ...targetParams, ...dragCoords })
    })
  }

  return { status: 'executed', value: undefined }
}
