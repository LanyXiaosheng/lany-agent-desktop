import { useLayoutEffect, useRef } from 'react'

export function useIslandShell(expanded: boolean, paneKey: string) {
  const shell = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = shell.current
    const content = panel.current
    if (!root || !content) {
      return
    }
    let interactive: boolean | undefined
    let pointer: { x: number; y: number } | null = null
    const syncInteractive = (): void => {
      const inside = !!pointer && root.contains(document.elementFromPoint(pointer.x, pointer.y))
      if (inside !== interactive) {
        interactive = inside
        void window.api?.skydive?.setIslandInteractive?.(inside)
      }
    }
    const syncHeight = (): void => {
      const height = Math.ceil(content.scrollHeight)
      if (height > 0) {
        root.style.setProperty('--panel-height', `${Math.min(height, window.innerHeight - 76)}px`)
      }
    }
    const move = (event: MouseEvent): void => {
      if (event.buttons) {
        return
      }
      pointer = { x: event.clientX, y: event.clientY }
      syncInteractive()
    }
    const leave = (): void => {
      pointer = null
      syncInteractive()
    }

    syncHeight()
    const observeRoot = new ResizeObserver(syncInteractive)
    observeRoot.observe(root)
    const measurePanel = new ResizeObserver(syncHeight)
    measurePanel.observe(content)

    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', move)
    document.addEventListener('mouseleave', leave)
    return () => {
      observeRoot.disconnect()
      measurePanel.disconnect()
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', move)
      document.removeEventListener('mouseleave', leave)
    }
  }, [])

  useLayoutEffect(() => {
    const root = shell.current
    const content = panel.current
    if (!root || !content || !expanded) {
      return
    }
    const height = Math.ceil(content.scrollHeight)
    if (height > 0) {
      root.style.setProperty('--panel-height', `${Math.min(height, window.innerHeight - 76)}px`)
    }
  }, [expanded, paneKey])

  return { shell, panel }
}
