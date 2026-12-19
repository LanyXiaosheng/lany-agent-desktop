import { useCallback, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Registry so a pane header can portal its actions into the single top header row of its tab group.
const slots = new Map<string, HTMLElement>()
const listeners = new Map<string, Set<() => void>>()

function notify(groupId: string): void {
  listeners.get(groupId)?.forEach((listener) => listener())
}

export function LanyHeaderActionsSlot({ groupId }: { groupId: string }): React.JSX.Element {
  const nodeRef = useRef<HTMLDivElement | null>(null)
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      const previous = nodeRef.current
      nodeRef.current = node
      if (node) {
        slots.set(groupId, node)
        notify(groupId)
        return
      }
      if (previous && slots.get(groupId) === previous) {
        slots.delete(groupId)
        notify(groupId)
      }
    },
    [groupId]
  )
  return (
    <div
      ref={ref}
      data-lany-header-actions-slot={groupId}
      className="flex shrink-0 items-center gap-0.5"
    />
  )
}

function useLanyHeaderActionsTarget(groupId: string): HTMLElement | null {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      let set = listeners.get(groupId)
      if (!set) {
        set = new Set()
        listeners.set(groupId, set)
      }
      set.add(onStoreChange)
      return () => {
        set?.delete(onStoreChange)
        if (set?.size === 0) {
          listeners.delete(groupId)
        }
      }
    },
    [groupId]
  )
  return useSyncExternalStore(subscribe, () => slots.get(groupId) ?? null)
}

/** Moves pane-header actions into the clean-mode header row; renders inline when no slot is mounted. */
export function LanyHeaderActionsPortal({
  groupId,
  children
}: {
  groupId: string
  children: ReactNode
}): React.JSX.Element {
  const target = useLanyHeaderActionsTarget(groupId)
  return target ? createPortal(children, target) : <>{children}</>
}
