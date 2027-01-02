import type {
  DiveRect,
  DiveTargetAppSummary,
  DiveTargetWindow
} from '../../shared/skydive/skydive-types'
import { isProtectedApprovalTarget } from '../../shared/skydive/skydive-safety'
import {
  callComputerSidecarListApps,
  callComputerSidecarListWindows
} from '../computer/sidecar-transport/sidecar-client'
import { getFrontmostMacAppFallback } from './skydive-macos-bridge'

export type DiveWindowRect = {
  x?: number | null
  y?: number | null
  width: number
  height: number
}

const MAX_LISTED_APPS = 10

export function toDiveRect(win: {
  x?: number | null
  y?: number | null
  width: number
  height: number
}): DiveRect {
  return {
    x: Math.round(win.x ?? 0),
    y: Math.round(win.y ?? 0),
    width: Math.max(1, Math.round(win.width)),
    height: Math.max(1, Math.round(win.height))
  }
}

/**
 * Snapshot the active non-Lany desktop application & main window BEFORE showing the Dive island
 * so opening the HUD never steals focus and loses the user's intended target window.
 */
export async function captureActiveTargetWindow(): Promise<DiveTargetWindow | null> {
  const frontmost = await getFrontmostMacAppFallback()
  const preferredName = frontmost && !isProtectedApprovalTarget(frontmost) ? frontmost : null

  try {
    const listed = await callComputerSidecarListApps()
    const running = listed.apps.filter(
      (entry) => entry.isRunning && !isProtectedApprovalTarget(entry.name)
    )
    const matched =
      (preferredName
        ? running.find((entry) => entry.name.toLowerCase() === preferredName.toLowerCase())
        : null) ??
      [...running].sort((a, b) => {
        const timeA = a.lastUsedAt ? Date.parse(a.lastUsedAt) : 0
        const timeB = b.lastUsedAt ? Date.parse(b.lastUsedAt) : 0
        return timeB - timeA
      })[0]

    const appName = matched?.name ?? preferredName
    if (!appName) {
      return null
    }

    try {
      const winList = await callComputerSidecarListWindows({ app: appName })
      const visible = winList.windows.filter((w) => !w.isMinimized && w.width > 40 && w.height > 40)
      const mainWin = visible.find((w) => w.isMain) ?? visible[0] ?? winList.windows[0]
      return {
        appName,
        bundleId: matched?.bundleId ?? winList.app.bundleId ?? null,
        windowId: mainWin?.id ?? null,
        windowTitle: mainWin?.title || appName,
        bounds: mainWin ? toDiveRect(mainWin) : null
      }
    } catch {
      return {
        appName,
        bundleId: matched?.bundleId ?? null,
        windowId: null,
        windowTitle: appName,
        bounds: null
      }
    }
  } catch {
    if (!preferredName) {
      return null
    }
    return {
      appName: preferredName,
      bundleId: null,
      windowId: null,
      windowTitle: preferredName,
      bounds: null
    }
  }
}

/** Enumerate running non-Lany desktop apps & their windows for the Target Chip picker. */
export async function listAvailableTargets(): Promise<DiveTargetAppSummary[]> {
  try {
    const listed = await callComputerSidecarListApps()
    const running = listed.apps
      .filter((entry) => entry.isRunning && !isProtectedApprovalTarget(entry.name))
      .sort((a, b) => {
        const timeA = a.lastUsedAt ? Date.parse(a.lastUsedAt) : 0
        const timeB = b.lastUsedAt ? Date.parse(b.lastUsedAt) : 0
        return timeB - timeA
      })
      .slice(0, MAX_LISTED_APPS)

    const enriched = await Promise.all(
      running.map(async (app) => {
        try {
          const winList = await callComputerSidecarListWindows({ app: app.name })
          return {
            name: app.name,
            bundleId: app.bundleId,
            pid: app.pid,
            lastUsedAt: app.lastUsedAt,
            windows: winList.windows
              .filter((w) => w.width > 40 && w.height > 40)
              .slice(0, 5)
              .map((w) => ({
                id: w.id ?? null,
                index: w.index,
                title: w.title || app.name,
                isMain: w.isMain === true,
                bounds: toDiveRect(w)
              }))
          }
        } catch {
          return {
            name: app.name,
            bundleId: app.bundleId,
            pid: app.pid,
            lastUsedAt: app.lastUsedAt,
            windows: []
          }
        }
      })
    )
    return enriched
  } catch {
    const frontmost = await getFrontmostMacAppFallback()
    if (frontmost && !isProtectedApprovalTarget(frontmost)) {
      return [
        {
          name: frontmost,
          bundleId: null,
          pid: 0,
          lastUsedAt: new Date().toISOString(),
          windows: []
        }
      ]
    }
    return []
  }
}

/**
 * Convert an element's window-local frame `[x, y, w, h]` into absolute screen coordinates
 * for pixel-accurate Guide spotlights and Act click ripples.
 */
export function resolveElementScreenRect(
  windowRect: DiveWindowRect,
  elementFrames: Readonly<Record<string, [number, number, number, number]>> | undefined,
  elementIndex: number | undefined
): DiveRect | null {
  if (!elementFrames || elementIndex === undefined) {
    return null
  }
  const frame = elementFrames[String(elementIndex)]
  if (!frame || frame.length < 4) {
    return null
  }
  const [fx, fy, fw, fh] = frame
  if (fw <= 0 || fh <= 0) {
    return null
  }
  return {
    x: Math.round((windowRect.x ?? 0) + fx),
    y: Math.round((windowRect.y ?? 0) + fy),
    width: Math.max(16, Math.round(fw)),
    height: Math.max(16, Math.round(fh))
  }
}

/**
 * Map a VLM's [0..1000, 0..1000] normalized coordinate onto window-local logical points and
 * absolute screen coordinates (UI-TARS / Qwen-VL / Gemini grounding convention).
 */
export function resolveNormalizedWindowPoint(
  windowRect: DiveWindowRect,
  normX: number,
  normY: number
): { localX: number; localY: number; screenX: number; screenY: number } {
  const clampedX = Math.max(0, Math.min(1000, normX))
  const clampedY = Math.max(0, Math.min(1000, normY))
  const localX = Math.round((clampedX / 1000) * Math.max(1, windowRect.width))
  const localY = Math.round((clampedY / 1000) * Math.max(1, windowRect.height))
  return {
    localX,
    localY,
    screenX: Math.round((windowRect.x ?? 0) + localX),
    screenY: Math.round((windowRect.y ?? 0) + localY)
  }
}

/** Map a VLM's normalized bounding box [x1, y1, x2, y2] in [0..1000] space to an absolute screen rect. */
export function resolveNormalizedScreenBox(
  windowRect: DiveWindowRect,
  normBox: readonly [number, number, number, number]
): DiveRect {
  const [x1, y1, x2, y2] = normBox
  const left = Math.max(0, Math.min(1000, Math.min(x1, x2)))
  const top = Math.max(0, Math.min(1000, Math.min(y1, y2)))
  const right = Math.max(0, Math.min(1000, Math.max(x1, x2)))
  const bottom = Math.max(0, Math.min(1000, Math.max(y1, y2)))
  const winX = windowRect.x ?? 0
  const winY = windowRect.y ?? 0
  return {
    x: Math.round(winX + (left / 1000) * windowRect.width),
    y: Math.round(winY + (top / 1000) * windowRect.height),
    width: Math.max(24, Math.round(((right - left) / 1000) * windowRect.width)),
    height: Math.max(24, Math.round(((bottom - top) / 1000) * windowRect.height))
  }
}
