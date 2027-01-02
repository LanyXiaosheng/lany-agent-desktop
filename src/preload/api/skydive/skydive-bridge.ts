import { ipcRenderer } from 'electron'
import { subscribeToIpc } from '../subscribe-to-ipc'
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
import type { SkydiveApi } from './skydive-api'

export const skydiveApi: SkydiveApi = {
  getState: (): Promise<DiveStateSnapshot | null> => ipcRenderer.invoke('skydive:getState'),
  toggleIsland: (): Promise<DiveStateSnapshot | null> => ipcRenderer.invoke('skydive:toggleIsland'),
  setIslandOpen: (open: boolean): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:setIslandOpen', open),
  setIslandInteractive: (interactive: boolean): Promise<void> =>
    ipcRenderer.invoke('skydive:setIslandInteractive', interactive),
  setExpanded: (expanded: boolean): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:setExpanded', expanded),
  setMode: (mode: DiveMode): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:setMode', mode),
  setActDelivery: (delivery: DiveActDelivery): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:setActDelivery', delivery),
  setListening: (listening: boolean): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:setListening', listening),
  updateTranscript: (text: string): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:updateTranscript', text),
  submitCommand: (request: DiveCommandRequest): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:submitCommand', request),
  handoffToAgent: (prompt?: string, targetApp?: string): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:handoffToAgent', { prompt, targetApp }),
  approvePending: (
    id: string,
    via: 'click' | 'voice' = 'click'
  ): Promise<DiveStateSnapshot | null> => ipcRenderer.invoke('skydive:approvePending', { id, via }),
  rejectPending: (id: string): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:rejectPending', id),
  confirmForegroundUpgrade: (id: string): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:confirmForegroundUpgrade', id),
  dismissForegroundUpgrade: (id: string): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:dismissForegroundUpgrade', id),
  emergencyStop: (reason?: string): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:emergencyStop', reason),
  clearAnnotations: (): Promise<void> => ipcRenderer.invoke('skydive:clearAnnotations'),
  clearAnswer: (): Promise<DiveStateSnapshot | null> => ipcRenderer.invoke('skydive:clearAnswer'),
  clearAudit: (): Promise<DiveStateSnapshot | null> => ipcRenderer.invoke('skydive:clearAudit'),
  getFastModelStatus: (): Promise<DiveFastModelStatus | null> =>
    ipcRenderer.invoke('skydive:getFastModelStatus'),
  saveFastModel: (config: DiveFastModelConfig): Promise<DiveFastModelStatus> =>
    ipcRenderer.invoke('skydive:saveFastModel', config),
  clearFastModel: (): Promise<DiveFastModelStatus> => ipcRenderer.invoke('skydive:clearFastModel'),
  discoverMagpie: (baseUrl?: string, apiKey?: string): Promise<DiveMagpieDiscovery> =>
    ipcRenderer.invoke('skydive:discoverMagpie', { baseUrl, apiKey }),
  discoverProviders: (): Promise<DiveProvidersDiscovery> =>
    ipcRenderer.invoke('skydive:discoverProviders'),
  listTargets: (): Promise<DiveTargetAppSummary[]> => ipcRenderer.invoke('skydive:listTargets'),
  pinTarget: (target: DiveTargetWindow | null): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:pinTarget', target),
  refreshTarget: (): Promise<DiveStateSnapshot | null> =>
    ipcRenderer.invoke('skydive:refreshTarget'),
  getPermissions: (): Promise<DivePermissionsStatus | null> =>
    ipcRenderer.invoke('skydive:getPermissions'),
  requestPermission: (
    permissionId?: 'accessibility' | 'screenshots'
  ): Promise<DivePermissionsStatus | null> =>
    ipcRenderer.invoke('skydive:requestPermission', permissionId),
  openPermissions: (): Promise<void> => ipcRenderer.invoke('skydive:openPermissions'),
  onStateChanged: (callback: (state: DiveStateSnapshot) => void): (() => void) =>
    subscribeToIpc('skydive:stateChanged', (_event, state: DiveStateSnapshot) => callback(state)),
  onOverlayChanged: (callback: (overlay: DiveOverlayState) => void): (() => void) =>
    subscribeToIpc('skydive:overlayChanged', (_event, overlay: DiveOverlayState) =>
      callback(overlay)
    ),
  onHandoffReceived: (callback: (payload: DiveHandoffPayload) => void): (() => void) =>
    subscribeToIpc('skydive:handoffReceived', (_event, payload: DiveHandoffPayload) =>
      callback(payload)
    )
}
