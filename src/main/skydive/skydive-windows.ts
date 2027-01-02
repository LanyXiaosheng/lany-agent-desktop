import { app, BrowserWindow, screen, type WebContents } from 'electron'
import type { DiveOverlayState, DiveStateSnapshot } from '../../shared/skydive/skydive-types'
import { isBackgroundLaunch } from '../window/activation/foreground-activation-policy'
import type { DiveWindowRect } from './skydive-target-resolver'
import { desktopPreloadPath, desktopRendererHtmlPath } from '../window/desktop-bundle-paths'

const ISLAND_SIZE = { width: 512, height: 620 }
const ISLAND_TOP_MARGIN = 12

let islandWindow: BrowserWindow | null = null
let latestOverlay: DiveOverlayState | null = null
let overlayWindow: BrowserWindow | null = null

function loadDiveView(win: BrowserWindow, view: 'island' | 'overlay'): void {
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    const base = process.env.ELECTRON_RENDERER_URL.replace(/\/+$/u, '')
    void win.loadURL(`${base}/dive.html?view=${view}`)
    return
  }
  void win.loadFile(desktopRendererHtmlPath('dive.html'), { query: { view } })
}

function activeDisplayBounds(): Electron.Rectangle {
  try {
    const cursor = screen.getCursorScreenPoint()
    return screen.getDisplayNearestPoint(cursor).workArea
  } catch {
    return screen.getPrimaryDisplay().workArea
  }
}

function islandBounds(): Electron.Rectangle {
  const area = activeDisplayBounds()
  const width = Math.min(ISLAND_SIZE.width, area.width)
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: area.y + ISLAND_TOP_MARGIN,
    width,
    height: Math.min(ISLAND_SIZE.height, area.height - ISLAND_TOP_MARGIN)
  }
}

export function setIslandInteractive(sender: WebContents, interactive: boolean): void {
  const win = islandWindow
  if (win && !win.isDestroyed() && win.webContents === sender) {
    win.setIgnoreMouseEvents(!interactive, { forward: !interactive })
  }
}

export function isSkydiveWindowSender(sender: WebContents): boolean {
  return (
    (islandWindow !== null && !islandWindow.isDestroyed() && islandWindow.webContents === sender) ||
    (overlayWindow !== null && !overlayWindow.isDestroyed() && overlayWindow.webContents === sender)
  )
}

export function ensureIslandWindow(options: { onClosed: () => void }): BrowserWindow {
  if (islandWindow && !islandWindow.isDestroyed()) {
    return islandWindow
  }
  const win = new BrowserWindow({
    ...islandBounds(),
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: desktopPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  })

  // Stealth HUD: exclude floating island from screen captures sent to vision models.
  win.setContentProtection(true)
  win.setIgnoreMouseEvents(true, { forward: true })
  win.setAlwaysOnTop(true, 'floating', 1)
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })

  win.on('closed', () => {
    if (islandWindow === win) {
      islandWindow = null
      options.onClosed()
    }
  })

  islandWindow = win
  loadDiveView(win, 'island')
  return win
}

export function showIslandWindow(onClosed: () => void): BrowserWindow {
  const win = ensureIslandWindow({ onClosed })
  win.setBounds(islandBounds(), false)
  if (!isBackgroundLaunch()) {
    win.show()
  }
  return win
}

export function hideIslandWindow(): void {
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.hide()
  }
}

export function ensureOverlayWindow(): BrowserWindow {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    return overlayWindow
  }
  const bounds = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    enableLargerThanScreen: true,
    focusable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: desktopPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  })

  // Click-through + capture stealth: users keep working while Guide/Action annotations render.
  win.setContentProtection(true)
  win.setIgnoreMouseEvents(true)
  win.setAlwaysOnTop(true, 'screen-saver', 1)
  win.webContents.on('did-finish-load', () => {
    if (latestOverlay && overlayWindow === win) {
      presentOverlay(win, latestOverlay)
    }
  })
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })

  win.on('closed', () => {
    if (overlayWindow === win) {
      overlayWindow = null
    }
  })

  overlayWindow = win
  loadDiveView(win, 'overlay')
  return win
}

function presentOverlay(win: BrowserWindow, state: DiveOverlayState): void {
  win.webContents.send('skydive:overlayChanged', state)
  if (!win.isVisible() && !isBackgroundLaunch()) {
    win.showInactive()
  }
}

export function syncOverlayWindow(state: DiveOverlayState, target?: DiveWindowRect): void {
  if (!state.active && !state.annotations.length) {
    latestOverlay = null
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.hide()
      if (!overlayWindow.webContents.isLoading()) {
        overlayWindow.webContents.send('skydive:overlayChanged', state)
      }
    }
    return
  }
  const win = ensureOverlayWindow()
  const rect = target ?? state.annotations[0]?.rect
  const { bounds } =
    rect && rect.x != null && rect.y != null
      ? screen.getDisplayMatching({
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        })
      : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const previous = win.getBounds()
  if (
    previous.x !== bounds.x ||
    previous.y !== bounds.y ||
    previous.width !== bounds.width ||
    previous.height !== bounds.height
  ) {
    win.setBounds(bounds, false)
  }
  const origin = win.getBounds()
  latestOverlay = {
    ...state,
    annotations: state.annotations.map((item) => {
      const next = { ...item }
      if (item.rect) {
        next.rect = { ...item.rect, x: item.rect.x - origin.x, y: item.rect.y - origin.y }
      }
      if (item.point) {
        next.point = { x: item.point.x - origin.x, y: item.point.y - origin.y }
      }
      return next
    })
  }
  if (!win.webContents.isLoading()) {
    presentOverlay(win, latestOverlay)
  }
}

export async function waitForDriveOverlay(signal: AbortSignal): Promise<void> {
  const win = overlayWindow
  if (!win || win.isDestroyed()) {
    throw new Error('接管提示不可用')
  }
  // Give a short action a visible, cancellable lead-in even on first load.
  const started = Date.now()
  while (win.webContents.isLoading()) {
    signal.throwIfAborted()
    if (Date.now() - started > 8000) {
      throw new Error('接管提示加载超时')
    }
    await new Promise((resolve) => setTimeout(resolve, 40))
  }
  await new Promise((resolve) => setTimeout(resolve, 240))
  signal.throwIfAborted()
  if (win.isDestroyed() || win.webContents.isCrashed() || !latestOverlay?.active) {
    throw new Error('接管提示不可用')
  }
}

export function sendDiveStateToIsland(snapshot: DiveStateSnapshot): void {
  if (!islandWindow || islandWindow.isDestroyed()) {
    return
  }
  if (!islandWindow.webContents.isLoading()) {
    islandWindow.webContents.send('skydive:stateChanged', snapshot)
  }
}

export function closeSkydiveWindows(): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.destroy()
  }
  overlayWindow = null
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.destroy()
  }
  islandWindow = null
}
