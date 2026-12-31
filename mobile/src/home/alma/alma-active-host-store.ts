import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { HostProfile } from '../../host-catalog/host-profile'
import type { MobileConnectionPath } from '../../transport/connection/stable-logical-rpc-client'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { Translate } from '../../i18n/mobile-i18n'
import type { MobileHomeData } from '../use-mobile-home-data'

const STORAGE_KEY = 'lany.mobile.alma.selectedHostId.v1'

let selectedHostId: string | null = null
let hydrated = false
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) {
    listener()
  }
}

export function getAlmaActiveHostId(): string | null {
  return selectedHostId
}

export function setAlmaActiveHostId(next: string | null): void {
  if (selectedHostId === next) {
    return
  }
  selectedHostId = next
  emit()
  if (next === null) {
    void AsyncStorage.removeItem(STORAGE_KEY).catch(() => {})
  } else {
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {})
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Shared active computer selection across Personal Home, Lists Hub, and Settings.
 * `null` means "All computers" (or auto-lead when only one computer is paired).
 */
export function useAlmaActiveHost(hosts: readonly HostProfile[]) {
  const rawId = useSyncExternalStore(subscribe, getAlmaActiveHostId, getAlmaActiveHostId)
  useEffect(() => {
    if (hydrated) {
      return
    }
    hydrated = true
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored && selectedHostId === null) {
          selectedHostId = stored
          emit()
        }
      })
      .catch(() => {})
  }, [])

  const activeHostId = useMemo(() => {
    if (!rawId) {
      return null
    }
    return hosts.some((host) => host.id === rawId) ? rawId : null
  }, [hosts, rawId])

  const activeHost = useMemo(
    () => (activeHostId ? (hosts.find((host) => host.id === activeHostId) ?? null) : null),
    [hosts, activeHostId]
  )

  return {
    selectedHostId: activeHostId,
    selectedHost: activeHost,
    setSelectedHostId: setAlmaActiveHostId
  }
}

export function hostConnectionSubtitle(
  state: ConnectionState | undefined,
  path: MobileConnectionPath | undefined,
  t: Translate
): string {
  if (state === 'connected') {
    if (path === 'lan') {
      return t('alma.hosts.connectedLan', '已连接 · 局域网')
    }
    if (path === 'tailscale') {
      return t('alma.hosts.connectedTailscale', '已连接 · Tailscale')
    }
    return t('alma.hosts.connectedRelay', '已连接 · 经中继')
  }
  if (state === 'connecting' || state === 'reconnecting') {
    return t('alma.hosts.connecting', '连接中…')
  }
  return t('alma.hosts.disconnected', '未连接')
}

/**
 * Projects a host-scoped view of MobileHomeData when the user picks a single computer in Lists Hub.
 */
export function filterMobileHomeDataByHost(
  data: MobileHomeData,
  hostId: string | null
): MobileHomeData {
  if (!hostId || !data.sortedHosts.some((host) => host.id === hostId)) {
    return data
  }
  const sortedHosts = data.sortedHosts.filter((host) => host.id === hostId)
  const connectedHosts = data.connectedHosts.filter((host) => host.id === hostId)
  const sortedHostCatalog = data.sortedHostCatalog.filter((entry) => entry.id === hostId)
  const activeAgents = data.activeAgents.filter((row) => row.hostId === hostId)
  const agentsNeedingYou = data.agentsNeedingYou.filter((row) => row.hostId === hostId)
  const botRows = data.bots.rows.filter((row) => row.pairedHostId === hostId)
  const botNeedsYou = botRows.reduce((sum, row) => sum + (row.kind === 'bot' ? row.needsYou : 0), 0)
  return {
    ...data,
    sortedHosts,
    connectedHosts,
    sortedHostCatalog,
    activeAgents,
    agentsNeedingYou,
    agentList: {
      ...data.agentList,
      hosts: sortedHosts
    },
    bots: {
      ...data.bots,
      rows: botRows,
      needsYou: botNeedsYou
    }
  }
}
