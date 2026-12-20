import { createRoot, type Root } from 'react-dom/client'

type RendererRootHotData = {
  lanyRendererRoot?: Root
}

export function getOrCreateRendererRoot(
  container: HTMLElement,
  hotData?: RendererRootHotData
): Root {
  const existingRoot = hotData?.lanyRendererRoot
  if (existingRoot) {
    return existingRoot
  }
  const root = createRoot(container)
  if (hotData) {
    hotData.lanyRendererRoot = root
  }
  return root
}
