import { useEffect, useState } from 'react'
import type { DiveProvidersDiscovery } from '../../../../shared/skydive/skydive-types'

const EMPTY_PROVIDERS: DiveProvidersDiscovery = {
  lany: [],
  magpie: {
    available: false,
    models: [],
    baseUrl: 'http://127.0.0.1:3425/v1',
    recommendedModelId: null,
    error: 'Magpie 未连接'
  },
  ollama: {
    available: false,
    models: [],
    baseUrl: 'http://127.0.0.1:11434/v1',
    recommendedModelId: null,
    error: 'Ollama 未连接'
  },
  recommended: null
}

/** Probe Lany configured providers, Magpie, and Ollama in parallel with cached state. */
export function useDiveProviders(active: boolean): {
  providers: DiveProvidersDiscovery | null
  probing: boolean
  refresh: () => void
} {
  const [providers, setProviders] = useState<DiveProvidersDiscovery | null>(null)
  const [probing, setProbing] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!active || !window.api?.skydive) {
      return
    }
    let live = true
    setProbing(true)
    void window.api.skydive
      .discoverProviders()
      .then((result) => {
        if (live) {
          setProviders(result)
        }
      })
      .catch(() => {
        if (live) {
          setProviders(EMPTY_PROVIDERS)
        }
      })
      .finally(() => {
        if (live) {
          setProbing(false)
        }
      })
    return () => {
      live = false
    }
  }, [active, revision])

  return { providers, probing, refresh: () => setRevision((n) => n + 1) }
}
