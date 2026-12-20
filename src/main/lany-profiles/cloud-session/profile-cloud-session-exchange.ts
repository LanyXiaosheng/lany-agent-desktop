import type {
  LanyCloudCapabilities,
  LanyCloudOrgSummary,
  LanyProfileCloudSummary
} from '../../../shared/lany-profiles/lany-profiles'

export type LanyCloudSessionExchangeResponse = {
  accessToken: string
  refreshToken: string
  expiresAt: number
  cloud: LanyProfileCloudSummary
  organizations?: LanyCloudOrgSummary[]
  capabilities: LanyCloudCapabilities
  /** From a refresh that sent this install's machine id, on an auth service that issues it. */
  wakeToken?: LanyCloudWakeToken
}

/** Opens the invite wake socket only; refused as any other token. */
export type LanyCloudWakeToken = { token: string; expiresAt: number }
