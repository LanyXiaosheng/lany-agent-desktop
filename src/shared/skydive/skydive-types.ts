export type DiveMode = 'ask' | 'guide' | 'act'

export type DiveActDelivery = 'background-first' | 'foreground'

export type DivePhase =
  | 'idle'
  | 'listening'
  | 'observing'
  | 'thinking'
  | 'streaming'
  | 'awaiting-approval'
  | 'awaiting-foreground'
  | 'acting'
  | 'guiding'
  | 'handoff'
  | 'paused'
  | 'error'

export type DiveRiskCategory = 'safe' | 'send' | 'delete' | 'payment' | 'system'

export type DiveActionEngine = 'local-ax' | 'ask-stream' | 'fast-brain' | 'agent-handoff'

export type DiveActionType =
  | 'click'
  | 'typeText'
  | 'pasteText'
  | 'setValue'
  | 'hotkey'
  | 'pressKey'
  | 'launchApp'
  | 'scroll'
  | 'drag'

export type DiveRect = {
  x: number
  y: number
  width: number
  height: number
}

export type DiveOverlayAnnotation = {
  id: string
  kind: 'highlight' | 'ripple' | 'banner'
  rect?: DiveRect
  point?: { x: number; y: number }
  label: string
  sublabel?: string
  tone: 'accent' | 'warning' | 'success'
  expiresAtMs?: number
}

export type DiveOverlayState = {
  active: boolean
  mode: DiveMode
  phase: DivePhase
  statusLabel: string
  annotations: DiveOverlayAnnotation[]
}

export type DivePermissionGrant = 'granted' | 'denied' | 'unknown' | 'unsupported'

export type DivePermissionsStatus = {
  accessibility: DivePermissionGrant
  screenshots: DivePermissionGrant
  checkedAtMs: number
}

export type DiveTargetWindow = {
  appName: string
  bundleId?: string | null
  windowId?: number | null
  windowTitle?: string | null
  bounds?: DiveRect | null
  pinned?: boolean
}

export type DiveTargetAppSummary = {
  name: string
  bundleId: string | null
  pid: number
  lastUsedAt: string | null
  windows: {
    id: number | null
    index: number
    title: string
    isMain: boolean
    bounds: DiveRect
  }[]
}

export type DiveAskAnswer = {
  id: string
  prompt: string
  text: string
  streaming: boolean
  targetApp: string
  windowTitle: string
  model: string | null
  error?: string | null
  updatedAtMs: number
}

export type DiveStepTraceEntry = {
  id: string
  step: number
  action: string
  summary: string
  status: 'running' | 'ok' | 'retrying' | 'blocked' | 'error'
  verification?: string
  durationMs?: number
}

export type DivePendingApproval = {
  id: string
  risk: Exclude<DiveRiskCategory, 'safe'>
  actionType: DiveActionType
  summary: string
  targetApp: string
  detail: string
  requiresPhysicalClick: boolean
  createdAtMs: number
}

export type DiveForegroundUpgrade = {
  id: string
  targetApp: string
  actionSummary: string
  reason: string
  createdAtMs: number
}

export type DiveAuditEntry = {
  id: string
  timestampMs: number
  mode: DiveMode
  prompt: string
  engine: DiveActionEngine
  targetApp: string
  actionSummary: string
  status: 'ok' | 'blocked' | 'cancelled' | 'error'
  durationMs: number
}

export type DiveHandoffPayload = {
  id: string
  prompt: string
  targetApp: string
  windowTitle: string
  axSummary: string
  screenshotDataUrl?: string
  answerContext?: string
  createdAtMs: number
}

export type DiveFastModelConfig = {
  baseUrl: string
  apiKey: string
  model: string
  supportsVision?: boolean
}

export type DiveFastModelSource = 'saved' | 'lany-provider' | 'magpie-auto' | 'ollama-auto' | null

export type DiveFastModelStatus = {
  configured: boolean
  baseUrl: string | null
  model: string | null
  source?: DiveFastModelSource
  providerLabel?: string | null
  fallbackReason?: string
}

export type DiveProviderKind = 'lany' | 'magpie' | 'ollama' | 'custom'

export type DiveMagpieModel = {
  id: string
  displayName: string
  supportsVision: boolean
  ownedBy: string | null
}

export type DiveMagpieDiscovery = {
  available: boolean
  baseUrl: string
  models: DiveMagpieModel[]
  recommendedModelId: string | null
  error: string | null
}

export type DiveProviderModel = DiveMagpieModel & {
  provider: DiveProviderKind
  baseUrl: string
  providerLabel?: string
  recommended?: boolean
}

export type DiveProvidersDiscovery = {
  lany: DiveProviderModel[]
  magpie: DiveMagpieDiscovery
  ollama: DiveMagpieDiscovery
  recommended: DiveProviderModel | null
}

export type DiveCommandRequest = {
  prompt: string
  mode?: DiveMode
  source: 'voice' | 'text' | 'handoff'
  targetApp?: string
  windowId?: number
}

export type DiveStateSnapshot = {
  islandOpen: boolean
  expanded: boolean
  mode: DiveMode
  actDelivery: DiveActDelivery
  phase: DivePhase
  listening: boolean
  liveTranscript: string
  statusMessage: string
  activeTargetApp: string | null
  pinnedTarget: DiveTargetWindow | null
  permissions: DivePermissionsStatus
  shortcutLabel: string
  driving: boolean
  escapeRegistered: boolean
  takeoverCount: number
  askAnswer: DiveAskAnswer | null
  stepTrace: DiveStepTraceEntry[]
  pendingApproval: DivePendingApproval | null
  pendingForegroundUpgrade: DiveForegroundUpgrade | null
  recentAudit: DiveAuditEntry[]
  fastModel: DiveFastModelStatus
  lastError: string | null
}

/** Normalize legacy persisted/IPC mode values ('background' | 'drive') into v2 modes ('ask' | 'guide' | 'act'). */
export function normalizeDiveMode(raw: unknown): DiveMode | null {
  if (raw === 'ask' || raw === 'guide' || raw === 'act') {
    return raw
  }
  if (raw === 'background' || raw === 'drive') {
    return 'act'
  }
  return null
}

export const SKYDIVE_IPC_CHANNELS = [
  'skydive:getState',
  'skydive:toggleIsland',
  'skydive:setIslandOpen',
  'skydive:setExpanded',
  'skydive:setIslandInteractive',
  'skydive:setMode',
  'skydive:setActDelivery',
  'skydive:setListening',
  'skydive:updateTranscript',
  'skydive:submitCommand',
  'skydive:handoffToAgent',
  'skydive:approvePending',
  'skydive:rejectPending',
  'skydive:confirmForegroundUpgrade',
  'skydive:dismissForegroundUpgrade',
  'skydive:emergencyStop',
  'skydive:clearAnnotations',
  'skydive:clearAnswer',
  'skydive:clearAudit',
  'skydive:getFastModelStatus',
  'skydive:saveFastModel',
  'skydive:clearFastModel',
  'skydive:discoverMagpie',
  'skydive:discoverProviders',
  'skydive:listTargets',
  'skydive:pinTarget',
  'skydive:refreshTarget',
  'skydive:getPermissions',
  'skydive:requestPermission',
  'skydive:openPermissions'
] as const

export type SkydiveIpcChannel = (typeof SKYDIVE_IPC_CHANNELS)[number]
