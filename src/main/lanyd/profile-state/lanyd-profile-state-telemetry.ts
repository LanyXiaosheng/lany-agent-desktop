import type { LanydProfileStateAuthoritySelection } from '../../../shared/remote-runtime/lanyd-distribution/lanyd-health-types'

/** Exclude paths, profile IDs and serialized state from fleet telemetry. */
export type { LanydProfileStateAuthoritySelection }

type LanydProfileStateTelemetrySink = (line: string) => void

export function formatLanydProfileStateAuthoritySelected(
  selection: LanydProfileStateAuthoritySelection
): string {
  // Select fields explicitly so structural typing cannot leak extra runtime data.
  return `[lanyd-telemetry] ${JSON.stringify({
    event: 'profile_state_authority_selected',
    backend: selection.backend,
    classification: selection.classification,
    authority_mode: selection.authority_mode,
    runtime: selection.runtime,
    migrated: selection.migrated
  })}`
}

/** Use stderr without desktop dependencies; telemetry failures must not block serving. */
export function emitLanydProfileStateAuthoritySelected(
  selection: LanydProfileStateAuthoritySelection,
  sink: LanydProfileStateTelemetrySink = (line) => console.error(line)
): void {
  try {
    sink(formatLanydProfileStateAuthoritySelected(selection))
  } catch {}
}
