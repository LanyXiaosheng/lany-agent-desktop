import type {
  DiveActDelivery,
  DiveCommandRequest,
  DiveFastModelConfig,
  DiveFastModelStatus,
  DiveHandoffPayload,
  DiveMagpieDiscovery,
  DiveMode,
  DiveOverlayState,
  DivePermissionsStatus,
  DiveProvidersDiscovery,
  DiveStateSnapshot,
  DiveTargetAppSummary,
  DiveTargetWindow
} from '../../../shared/skydive/skydive-types'

export type SkydiveApi = {
  getState: () => Promise<DiveStateSnapshot | null>
  toggleIsland: () => Promise<DiveStateSnapshot | null>
  setIslandOpen: (open: boolean) => Promise<DiveStateSnapshot | null>
  setIslandInteractive: (interactive: boolean) => Promise<void>
  setExpanded: (expanded: boolean) => Promise<DiveStateSnapshot | null>
  setMode: (mode: DiveMode) => Promise<DiveStateSnapshot | null>
  setActDelivery: (delivery: DiveActDelivery) => Promise<DiveStateSnapshot | null>
  setListening: (listening: boolean) => Promise<DiveStateSnapshot | null>
  updateTranscript: (text: string) => Promise<DiveStateSnapshot | null>
  submitCommand: (request: DiveCommandRequest) => Promise<DiveStateSnapshot | null>
  handoffToAgent: (prompt?: string, targetApp?: string) => Promise<DiveStateSnapshot | null>
  approvePending: (id: string, via?: 'click' | 'voice') => Promise<DiveStateSnapshot | null>
  rejectPending: (id: string) => Promise<DiveStateSnapshot | null>
  confirmForegroundUpgrade: (id: string) => Promise<DiveStateSnapshot | null>
  dismissForegroundUpgrade: (id: string) => Promise<DiveStateSnapshot | null>
  emergencyStop: (reason?: string) => Promise<DiveStateSnapshot | null>
  clearAnnotations: () => Promise<void>
  clearAnswer: () => Promise<DiveStateSnapshot | null>
  clearAudit: () => Promise<DiveStateSnapshot | null>
  getFastModelStatus: () => Promise<DiveFastModelStatus | null>
  saveFastModel: (config: DiveFastModelConfig) => Promise<DiveFastModelStatus>
  clearFastModel: () => Promise<DiveFastModelStatus>
  discoverMagpie: (baseUrl?: string, apiKey?: string) => Promise<DiveMagpieDiscovery>
  discoverProviders: () => Promise<DiveProvidersDiscovery>
  listTargets: () => Promise<DiveTargetAppSummary[]>
  pinTarget: (target: DiveTargetWindow | null) => Promise<DiveStateSnapshot | null>
  refreshTarget: () => Promise<DiveStateSnapshot | null>
  getPermissions: () => Promise<DivePermissionsStatus | null>
  requestPermission: (
    permissionId?: 'accessibility' | 'screenshots'
  ) => Promise<DivePermissionsStatus | null>
  openPermissions: () => Promise<void>
  onStateChanged: (callback: (state: DiveStateSnapshot) => void) => () => void
  onOverlayChanged: (callback: (overlay: DiveOverlayState) => void) => () => void
  onHandoffReceived: (callback: (payload: DiveHandoffPayload) => void) => () => void
}
