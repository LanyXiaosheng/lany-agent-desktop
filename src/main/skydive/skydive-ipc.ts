import { app, globalShortcut, ipcMain, type IpcMainInvokeEvent } from 'electron'
import {
  normalizeDiveMode,
  SKYDIVE_IPC_CHANNELS,
  type DiveCommandRequest,
  type DiveFastModelConfig,
  type DiveTargetWindow
} from '../../shared/skydive/skydive-types'
import type { IpcHandleRegistrar } from '../ipc/lazy-ipc-handle-group'
import { isFullTrustWindowSender } from '../window/app-window-registry'
import { getSkydiveCoordinator } from './skydive-coordinator'
import {
  discoverConfiguredMagpie,
  discoverConfiguredProviders,
  getFastModelStatus
} from './skydive-fast-brain'
import { discoverLocalMagpie } from './skydive-magpie'
import { isSkydiveWindowSender, setIslandInteractive } from './skydive-windows'

const SHORTCUT_CANDIDATES: readonly { accelerator: string; label: string }[] =
  process.platform === 'darwin'
    ? [
        { accelerator: 'CommandOrControl+Shift+Space', label: '⌘⇧Space' },
        { accelerator: 'Control+Option+Space', label: '⌃⌥Space' }
      ]
    : [
        { accelerator: 'CommandOrControl+Shift+Space', label: 'Ctrl+Shift+Space' },
        { accelerator: 'Control+Alt+Space', label: 'Ctrl+Alt+Space' }
      ]

let registeredAccelerator: string | null = null
let willQuitHookInstalled = false

function assertAuthorizedSender(event: IpcMainInvokeEvent): boolean {
  return isFullTrustWindowSender(event.sender) || isSkydiveWindowSender(event.sender)
}

function parseTargetWindow(raw: unknown): DiveTargetWindow | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const obj = raw as Partial<DiveTargetWindow>
  if (typeof obj.appName !== 'string' || !obj.appName.trim()) {
    return null
  }
  return {
    appName: obj.appName.trim(),
    bundleId: typeof obj.bundleId === 'string' ? obj.bundleId : null,
    windowId: typeof obj.windowId === 'number' ? obj.windowId : null,
    windowTitle: typeof obj.windowTitle === 'string' ? obj.windowTitle : obj.appName.trim(),
    bounds: obj.bounds ?? null,
    pinned: true
  }
}

export function registerSkydiveGlobalShortcut(): string | null {
  if (registeredAccelerator) {
    return registeredAccelerator
  }
  const coordinator = getSkydiveCoordinator()
  for (const candidate of SHORTCUT_CANDIDATES) {
    try {
      const ok = globalShortcut.register(candidate.accelerator, () => {
        void coordinator.toggleIsland()
      })
      if (ok) {
        registeredAccelerator = candidate.accelerator
        coordinator.setShortcutLabel(candidate.label)
        break
      }
    } catch {
      // Try next fallback accelerator.
    }
  }
  if (!willQuitHookInstalled) {
    willQuitHookInstalled = true
    app.once('will-quit', () => {
      if (registeredAccelerator) {
        try {
          globalShortcut.unregister(registeredAccelerator)
        } catch {
          // Ignore teardown errors.
        }
        registeredAccelerator = null
      }
      coordinator.dispose()
    })
  }
  return registeredAccelerator
}

export function toggleLanyDiveFromHost(): void {
  void getSkydiveCoordinator().toggleIsland()
}

export function registerSkydiveHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
  if (ipc === ipcMain) {
    for (const channel of SKYDIVE_IPC_CHANNELS) {
      ipcMain.removeHandler(channel)
    }
  }
  registerSkydiveGlobalShortcut()
  const coordinator = getSkydiveCoordinator()

  ipc.handle('skydive:getState', (event) =>
    assertAuthorizedSender(event) ? coordinator.getState() : null
  )
  ipc.handle('skydive:toggleIsland', async (event) =>
    assertAuthorizedSender(event) ? await coordinator.toggleIsland() : null
  )
  ipc.handle('skydive:setIslandOpen', async (event, open: unknown) =>
    assertAuthorizedSender(event) ? await coordinator.setIslandOpen(open === true) : null
  )
  ipc.handle('skydive:setIslandInteractive', (event, interactive: unknown) => {
    setIslandInteractive(event.sender, interactive === true)
  })
  ipc.handle('skydive:setExpanded', (event, expanded: unknown) =>
    assertAuthorizedSender(event) ? coordinator.setExpanded(expanded === true) : null
  )
  ipc.handle('skydive:setMode', (event, rawMode: unknown) => {
    const mode = normalizeDiveMode(rawMode)
    return assertAuthorizedSender(event) && mode
      ? coordinator.setMode(mode)
      : coordinator.getState()
  })
  ipc.handle('skydive:setActDelivery', (event, delivery: unknown) => {
    if (!assertAuthorizedSender(event)) {
      return coordinator.getState()
    }
    if (delivery === 'background-first' || delivery === 'foreground') {
      return coordinator.setActDelivery(delivery)
    }
    return coordinator.getState()
  })
  ipc.handle('skydive:setListening', (event, listening: unknown) =>
    assertAuthorizedSender(event) ? coordinator.setListening(listening === true) : null
  )
  ipc.handle('skydive:updateTranscript', (event, text: unknown) =>
    assertAuthorizedSender(event) && typeof text === 'string'
      ? coordinator.updateTranscript(text)
      : null
  )
  ipc.handle('skydive:submitCommand', async (event, raw: unknown) => {
    if (!assertAuthorizedSender(event) || !raw || typeof raw !== 'object') {
      return coordinator.getState()
    }
    const candidate = raw as Partial<DiveCommandRequest>
    if (typeof candidate.prompt !== 'string') {
      return coordinator.getState()
    }
    return await coordinator.submitCommand({
      prompt: candidate.prompt,
      mode: normalizeDiveMode(candidate.mode) ?? undefined,
      source:
        candidate.source === 'voice' || candidate.source === 'handoff' ? candidate.source : 'text',
      targetApp: typeof candidate.targetApp === 'string' ? candidate.targetApp : undefined,
      windowId: typeof candidate.windowId === 'number' ? candidate.windowId : undefined
    })
  })
  ipc.handle('skydive:handoffToAgent', async (event, raw: unknown) => {
    if (!assertAuthorizedSender(event) || !raw || typeof raw !== 'object') {
      return coordinator.getState()
    }
    const args = raw as { prompt?: unknown; targetApp?: unknown }
    const prompt = typeof args.prompt === 'string' ? args.prompt : ''
    const targetApp = typeof args.targetApp === 'string' ? args.targetApp : undefined
    return await coordinator.handoffToAgent(prompt || '请结合当前屏幕画面协助处理', targetApp)
  })
  ipc.handle('skydive:approvePending', async (event, raw: unknown) => {
    if (!assertAuthorizedSender(event) || !raw || typeof raw !== 'object') {
      return coordinator.getState()
    }
    const args = raw as { id?: unknown; via?: unknown }
    if (typeof args.id !== 'string') {
      return coordinator.getState()
    }
    return await coordinator.approvePending(args.id, args.via === 'voice' ? 'voice' : 'click')
  })
  ipc.handle('skydive:rejectPending', (event, id: unknown) =>
    assertAuthorizedSender(event) && typeof id === 'string'
      ? coordinator.rejectPending(id)
      : coordinator.getState()
  )
  ipc.handle('skydive:confirmForegroundUpgrade', async (event, id: unknown) =>
    assertAuthorizedSender(event) && typeof id === 'string'
      ? await coordinator.confirmForegroundUpgrade(id)
      : coordinator.getState()
  )
  ipc.handle('skydive:dismissForegroundUpgrade', (event, id: unknown) =>
    assertAuthorizedSender(event) && typeof id === 'string'
      ? coordinator.dismissForegroundUpgrade(id)
      : coordinator.getState()
  )
  ipc.handle('skydive:emergencyStop', (event, reason: unknown) =>
    assertAuthorizedSender(event)
      ? coordinator.emergencyStop(typeof reason === 'string' ? reason : undefined)
      : null
  )
  ipc.handle('skydive:clearAnnotations', (event) => {
    if (assertAuthorizedSender(event)) {
      coordinator.clearAnnotations()
    }
  })
  ipc.handle('skydive:clearAnswer', (event) =>
    assertAuthorizedSender(event) ? coordinator.clearAnswer() : null
  )
  ipc.handle('skydive:clearAudit', (event) =>
    assertAuthorizedSender(event) ? coordinator.clearAudit() : null
  )
  ipc.handle('skydive:getFastModelStatus', (event) =>
    assertAuthorizedSender(event) ? getFastModelStatus() : null
  )
  ipc.handle('skydive:saveFastModel', (event, raw: unknown) => {
    if (!assertAuthorizedSender(event) || !raw || typeof raw !== 'object') {
      return getFastModelStatus()
    }
    const config = raw as Partial<DiveFastModelConfig>
    return coordinator.saveFastModel({
      baseUrl: typeof config.baseUrl === 'string' ? config.baseUrl : '',
      apiKey: typeof config.apiKey === 'string' ? config.apiKey : '',
      supportsVision:
        typeof config.supportsVision === 'boolean' ? config.supportsVision : undefined,
      model: typeof config.model === 'string' ? config.model : ''
    })
  })
  ipc.handle('skydive:clearFastModel', (event) =>
    assertAuthorizedSender(event) ? coordinator.clearFastModel() : getFastModelStatus()
  )
  ipc.handle('skydive:discoverMagpie', async (event, raw: unknown) => {
    if (!assertAuthorizedSender(event)) {
      return {
        available: false,
        baseUrl: 'http://127.0.0.1:3425/v1',
        models: [],
        recommendedModelId: null,
        error: 'Unauthorized sender'
      }
    }
    const args =
      raw && typeof raw === 'object' ? (raw as { baseUrl?: unknown; apiKey?: unknown }) : {}
    if (!args.baseUrl && !args.apiKey) {
      return discoverConfiguredMagpie()
    }
    return await discoverLocalMagpie(
      typeof args.baseUrl === 'string' && args.baseUrl.trim() ? args.baseUrl : undefined,
      typeof args.apiKey === 'string' && args.apiKey.trim() ? args.apiKey : undefined
    )
  })
  ipc.handle('skydive:discoverProviders', async (event) => {
    if (!assertAuthorizedSender(event)) {
      return {
        lany: [],
        magpie: {
          available: false,
          baseUrl: 'http://127.0.0.1:3425/v1',
          models: [],
          recommendedModelId: null,
          error: 'Unauthorized sender'
        },
        ollama: {
          available: false,
          baseUrl: 'http://127.0.0.1:11434/v1',
          models: [],
          recommendedModelId: null,
          error: 'Unauthorized sender'
        },
        recommended: null
      }
    }
    return await discoverConfiguredProviders()
  })
  ipc.handle('skydive:listTargets', async (event) =>
    assertAuthorizedSender(event) ? await coordinator.listTargets() : []
  )
  ipc.handle('skydive:pinTarget', (event, raw: unknown) =>
    assertAuthorizedSender(event) ? coordinator.pinTarget(parseTargetWindow(raw)) : null
  )
  ipc.handle('skydive:refreshTarget', async (event) =>
    assertAuthorizedSender(event) ? await coordinator.refreshTarget() : null
  )
  ipc.handle('skydive:getPermissions', async (event) =>
    assertAuthorizedSender(event) ? await coordinator.refreshPermissions() : null
  )
  ipc.handle('skydive:requestPermission', async (event, id: unknown) => {
    if (!assertAuthorizedSender(event)) {
      return null
    }
    const permId = id === 'accessibility' || id === 'screenshots' ? id : undefined
    return await coordinator.requestPermission(permId)
  })
  ipc.handle('skydive:openPermissions', async (event) => {
    if (assertAuthorizedSender(event)) {
      await coordinator.requestPermission()
    }
  })
}
