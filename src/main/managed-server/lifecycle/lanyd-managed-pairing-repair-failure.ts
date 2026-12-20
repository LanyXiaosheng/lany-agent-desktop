export const LANYD_PAIRING_REPAIR_FAILED_CODE = 'lanyd_pairing_repair_failed'

export class LanydManagedPairingRepairFailedError extends Error {
  readonly code = LANYD_PAIRING_REPAIR_FAILED_CODE
  constructor(reason: string) {
    super(
      `${LANYD_PAIRING_REPAIR_FAILED_CODE}: the Lany Agent server on this host no longer accepts this ` +
        `computer, and Lany Agent couldn't pair with it again over SSH: ${reason}. Nothing on the host ` +
        `was stopped; its terminals can't be verified until Lany Agent pairs again. Connect again to retry.`
    )
    this.name = 'LanydManagedPairingRepairFailedError'
  }
}
