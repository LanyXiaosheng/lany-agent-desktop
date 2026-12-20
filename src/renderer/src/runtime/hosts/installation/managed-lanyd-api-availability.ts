import type { ManagedLanydPreloadApi } from '../../../../../preload/api/runtime/managed-lanyd-api'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'

/** Web fallback stubs cannot manage SSH hosts. */
export function getManagedLanydApi(): ManagedLanydPreloadApi | undefined {
  return isWebClientLocation() ? undefined : window.api.runtimeEnvironments.managedLanyd
}
