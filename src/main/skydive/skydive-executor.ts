import { randomUUID } from 'node:crypto'
import type {
  ComputerActionResult,
  ComputerSnapshotData
} from '../../shared/computer/computer-use-runtime-types'
import type { DiveActionType, DiveMode } from '../../shared/skydive/skydive-types'
import {
  matchAxElement,
  parseDiveLocalIntent,
  parseDiveSlashCommand
} from '../../shared/skydive/skydive-ax-matcher'
import {
  assessDiveActionRisk,
  isProtectedApprovalTarget
} from '../../shared/skydive/skydive-safety'
import {
  callComputerSidecarAction,
  callComputerSidecarLaunchApp,
  callComputerSidecarSnapshot
} from '../computer/sidecar-transport/sidecar-client'
import { executeDiveAskMode } from './skydive-ask-engine'
import type { DiveExecutionHost } from './skydive-execution-host'
import { runFastBrainStep } from './skydive-fast-brain-step'
import { launchMacAppFallback, resolveMacAppName } from './skydive-macos-bridge'
import {
  captureActiveTargetWindow,
  resolveElementScreenRect,
  toDiveRect,
  type DiveWindowRect
} from './skydive-target-resolver'

export type { DiveExecutionHost, DiveWindowRect }

export const scrollLabels = {
  up: '向上滚动',
  down: '向下滚动',
  left: '向左滚动',
  right: '向右滚动'
}

export async function launchDiveApp(appQuery: string, activate: boolean): Promise<string> {
  const resolved = resolveMacAppName(appQuery)
  try {
    const launched = await callComputerSidecarLaunchApp({ app: resolved, activate })
    return launched.app.name
  } catch (error) {
    if (process.platform === 'darwin') {
      return await launchMacAppFallback(resolved, activate)
    }
    throw error
  }
}

export async function resolveForegroundTargetApp(): Promise<string | null> {
  const captured = await captureActiveTargetWindow()
  return captured?.appName ?? null
}

export async function runOrGateDiveAction<T = ComputerActionResult | void>(
  host: DiveExecutionHost,
  input: {
    actionType: DiveActionType
    targetApp: string
    targetLabel: string
    prompt: string
    mode: DiveMode
    startedAt: number
    engine: 'local-ax' | 'fast-brain'
    keepRunning?: boolean
    foreground?: boolean
    execute: () => Promise<T>
  }
): Promise<{ status: 'executed'; value: T } | { status: 'awaiting-approval' }> {
  const risk = assessDiveActionRisk({
    actionType: input.actionType,
    targetLabel: input.targetLabel,
    prompt: input.prompt
  })

  const gatedRisk = risk.requiresApproval && risk.category !== 'safe' ? risk.category : null
  const run = async (): Promise<T> => {
    await host.beginAction(`正在 ${input.targetApp} 执行：${input.targetLabel}`, input.foreground)
    const value = await host.runSyntheticInput(input.execute)
    host.pushAudit({
      mode: input.mode,
      prompt: input.prompt,
      engine: input.engine,
      targetApp: input.targetApp,
      actionSummary: `${input.actionType}: ${input.targetLabel}`,
      status: 'ok',
      durationMs: Date.now() - input.startedAt
    })
    if (gatedRisk || !input.keepRunning) {
      host.setPhase('idle', `已完成：${input.targetLabel}`)
    }
    return value
  }

  if (gatedRisk) {
    host.requestApproval(
      {
        id: randomUUID(),
        risk: gatedRisk,
        actionType: input.actionType,
        summary: `${input.targetApp} · ${input.targetLabel}`,
        targetApp: input.targetApp,
        detail: risk.reason,
        requiresPhysicalClick: risk.requiresPhysicalClick,
        createdAtMs: Date.now()
      },
      async () => {
        await run()
      }
    )
    return { status: 'awaiting-approval' }
  }
  const value = await run()
  return { status: 'executed', value }
}

export async function executeDiveCommand(
  host: DiveExecutionHost,
  input: {
    prompt: string
    mode: DiveMode
    source: 'voice' | 'text' | 'handoff'
    explicitTargetApp?: string
    explicitWindowId?: number | null
    signal: AbortSignal
  }
): Promise<void> {
  const startedAt = Date.now()
  const slash = parseDiveSlashCommand(input.prompt)
  const effectivePrompt = slash ? slash.prompt : input.prompt
  const effectiveMode: DiveMode = slash?.modeOverride ?? input.mode

  if (input.source === 'handoff' || slash?.forceHandoff) {
    await host.handoffToAgent(effectivePrompt, input.explicitTargetApp)
    return
  }

  const intent = parseDiveLocalIntent(effectivePrompt)
  if (effectiveMode !== 'ask' && intent.kind === 'handoff') {
    await host.handoffToAgent(effectivePrompt, input.explicitTargetApp)
    return
  }

  const pinned = host.getPinnedTarget()
  const targetApp =
    input.explicitTargetApp ?? pinned?.appName ?? (await resolveForegroundTargetApp())
  const targetWindowId = input.explicitWindowId ?? pinned?.windowId ?? null
  input.signal.throwIfAborted()

  if (effectiveMode === 'act' && intent.kind === 'launch') {
    const resolvedName = resolveMacAppName(intent.appQuery)
    await runOrGateDiveAction(host, {
      actionType: 'launchApp',
      targetApp: resolvedName,
      targetLabel: `打开 ${intent.appQuery}`,
      prompt: effectivePrompt,
      mode: effectiveMode,
      startedAt,
      engine: 'local-ax',
      foreground: host.getActDelivery() === 'foreground',
      execute: async () => {
        const launchedName = await launchDiveApp(
          intent.appQuery,
          host.getActDelivery() === 'foreground'
        )
        host.setTargetApp(launchedName)
      }
    })
    return
  }

  if (!targetApp) {
    host.setError('未检测到目标桌面应用，请点击顶栏窗口标签选择目标或授予「辅助功能」权限')
    return
  }
  if (isProtectedApprovalTarget(targetApp)) {
    host.setPhase('paused', '安全策略已拦截：禁止 AI 操控 Lany Agent 自身界面')
    return
  }
  host.setTargetApp(targetApp, pinned?.windowTitle ?? undefined, targetWindowId)

  if (effectiveMode === 'ask') {
    await executeDiveAskMode(host, {
      prompt: effectivePrompt,
      targetApp,
      windowId: targetWindowId,
      startedAt,
      signal: input.signal
    })
    return
  }

  host.setPhase('observing', `正在读取 ${targetApp} 控件树与位置…`)
  let snapshotData: ComputerSnapshotData | null = null
  let windowTitle = pinned?.windowTitle ?? targetApp
  let windowRect: DiveWindowRect = pinned?.bounds ?? { x: 0, y: 0, width: 1280, height: 800 }
  try {
    const snapRes = await callComputerSidecarSnapshot({
      app: targetApp,
      ...(targetWindowId != null ? { windowId: targetWindowId } : {}),
      noScreenshot: true,
      includeElementFrames: true
    })
    input.signal.throwIfAborted()
    snapshotData = snapRes.snapshot
    windowTitle = snapRes.snapshot.window.title || windowTitle
    windowRect = snapRes.snapshot.window
    host.setTargetApp(targetApp, windowTitle, snapRes.snapshot.window.id ?? targetWindowId)
    host.setTargetRect(windowRect)
  } catch {
    input.signal.throwIfAborted()
  }

  const treeText = snapshotData?.treeText ?? ''
  if (treeText && effectiveMode === 'act' && intent.kind === 'scroll') {
    await runOrGateDiveAction(host, {
      actionType: 'scroll',
      targetApp,
      targetLabel: scrollLabels[intent.direction],
      prompt: effectivePrompt,
      mode: effectiveMode,
      startedAt,
      engine: 'local-ax',
      execute: async () => {
        await callComputerSidecarAction('scroll', {
          app: targetApp,
          ...(targetWindowId != null ? { windowId: targetWindowId } : {}),
          direction: intent.direction,
          x: Math.round(windowRect.width / 2),
          y: Math.round(windowRect.height / 2)
        })
      }
    })
    return
  }

  if (treeText && (intent.kind === 'guide' || intent.kind === 'click')) {
    const match = matchAxElement(treeText, intent.targetQuery)
    if (match) {
      const elementRect =
        resolveElementScreenRect(windowRect, snapshotData?.elementFrames, match.node.index) ??
        toDiveRect(windowRect)
      if (effectiveMode === 'guide' || intent.kind === 'guide') {
        host.showGuide(elementRect, match.node.label, `${targetApp} · 控件 #${match.node.index}`)
        host.pushAudit({
          mode: 'guide',
          prompt: effectivePrompt,
          engine: 'local-ax',
          targetApp,
          actionSummary: `精准定位控件：${match.node.label}`,
          status: 'ok',
          durationMs: Date.now() - startedAt
        })
        host.setPhase('guiding', `已精准标出「${match.node.label}」(#${match.node.index})`)
        return
      }
      host.showClickRipple(
        { x: elementRect.x + elementRect.width / 2, y: elementRect.y + elementRect.height / 2 },
        match.node.label
      )
      await runOrGateDiveAction(host, {
        actionType: 'click',
        targetApp,
        targetLabel: match.node.label,
        prompt: effectivePrompt,
        mode: effectiveMode,
        startedAt,
        engine: 'local-ax',
        execute: async () => {
          await callComputerSidecarAction('click', {
            app: targetApp,
            ...(targetWindowId != null ? { windowId: targetWindowId } : {}),
            elementIndex: match.node.index,
            restoreWindow: host.getActDelivery() === 'foreground'
          })
        }
      })
      return
    }
  }

  if (treeText && effectiveMode === 'act' && intent.kind === 'type') {
    await runOrGateDiveAction(host, {
      actionType: 'pasteText',
      targetApp,
      targetLabel: intent.text.slice(0, 24),
      prompt: effectivePrompt,
      mode: effectiveMode,
      startedAt,
      engine: 'local-ax',
      execute: async () => {
        await callComputerSidecarAction('pasteText', {
          app: targetApp,
          ...(targetWindowId != null ? { windowId: targetWindowId } : {}),
          text: intent.text,
          restoreWindow: host.getActDelivery() === 'foreground'
        })
      }
    })
    return
  }

  await runFastBrainStep(host, {
    prompt: effectivePrompt,
    mode: intent.kind === 'guide' ? 'guide' : effectiveMode,
    targetApp,
    windowId: targetWindowId,
    windowTitle,
    windowRect,
    startedAt,
    signal: input.signal
  })
}
