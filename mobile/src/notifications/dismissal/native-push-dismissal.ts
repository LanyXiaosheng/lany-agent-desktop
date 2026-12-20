import type { LanyPushPayload } from '../payload-identity/push-payload'

export type NativeDismissal = {
  rememberAll(payloads: readonly LanyPushPayload[]): Promise<void>
  wasDismissed(payload: LanyPushPayload): Promise<boolean>
}
// Android and web use JavaScript storage; iOS requires the native ledger.
export const nativePushDismissal: NativeDismissal | null = null
