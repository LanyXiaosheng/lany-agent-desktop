import { shell } from 'electron'
import type { DivePermissionGrant, DivePermissionsStatus } from '../../shared/skydive/skydive-types'
import { computerUsePermissionStatusGate } from '../computer/macos-permissions/macos-computer-use-permission-status-gate'
import { openComputerUsePermissions } from '../computer/macos-permissions/macos-computer-use-permissions'

function mapGrant(raw: string | undefined): DivePermissionGrant {
  if (raw === 'granted' || raw === 'denied' || raw === 'unsupported') {
    return raw
  }
  return 'unknown'
}

/** Read macOS Accessibility + Screen Recording status via Lany Computer Use's native status gate. */
export async function readDivePermissionsStatus(): Promise<DivePermissionsStatus> {
  if (process.platform !== 'darwin') {
    return {
      accessibility: 'unsupported',
      screenshots: 'unsupported',
      checkedAtMs: Date.now()
    }
  }
  try {
    const result = await computerUsePermissionStatusGate.read()
    const byId = new Map(result.permissions.map((item) => [item.id, item.status]))
    return {
      accessibility: mapGrant(byId.get('accessibility')),
      screenshots: mapGrant(byId.get('screenshots')),
      checkedAtMs: Date.now()
    }
  } catch {
    return {
      accessibility: 'unknown',
      screenshots: 'unknown',
      checkedAtMs: Date.now()
    }
  }
}

/** Open Lany Computer Use's native macOS permission guide (falls back to System Settings if helper is absent). */
export async function requestDivePermission(
  permissionId?: 'accessibility' | 'screenshots'
): Promise<DivePermissionsStatus> {
  if (process.platform !== 'darwin') {
    return readDivePermissionsStatus()
  }
  try {
    await openComputerUsePermissions(permissionId, { skipGranted: false })
  } catch {
    const anchor =
      permissionId === 'screenshots' ? 'Privacy_ScreenCapture' : 'Privacy_Accessibility'
    await shell
      .openExternal(`x-apple.systempreferences:com.apple.preference.security?${anchor}`)
      .catch(() => undefined)
  }
  computerUsePermissionStatusGate.invalidate()
  return readDivePermissionsStatus()
}
