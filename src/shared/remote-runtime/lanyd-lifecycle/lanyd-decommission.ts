import type { LanydManagedRefusal } from './lanyd-managed-runtime'
import type { LanydDaemonRetirementVerdict } from './lanyd-stop-request'

export type LanydDecommissionResult =
  | {
      outcome: 'decommissioned'
      version: string
      /** The daemon's fate: `retired`, or kept with its terminals (`live`/`unverifiable`). */
      retirement: LanydDaemonRetirementVerdict
    }
  | LanydManagedRefusal
