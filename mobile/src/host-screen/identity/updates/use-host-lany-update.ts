import { useCallback, useSyncExternalStore } from 'react'
import {
  readHostLanyUpdateState,
  subscribeHostLanyUpdate,
  subscribeHostLanyUpdates,
  type HostLanyUpdate
} from './host-lany-update'

/** The version a restart the phone asked for is heading to, while the computer is away. */
export function useHostLanyRestartingTo(key: string): string | null {
  const restartingTo = (): string | null => {
    const entry = readHostLanyUpdateState(key).entry
    return entry?.phase === 'restarting' ? entry.targetVersion : null
  }
  return useSyncExternalStore(useKeySubscription(key), restartingTo, restartingTo)
}

/** The keys among these whose update passes `due`, joined by newlines: a string, so only a change in
 *  that set re-renders. */
export function useDueHostLanyUpdateKeys(
  keys: readonly string[],
  due: (update: HostLanyUpdate) => boolean
): string {
  const dueKeys = (): string => keys.filter((key) => due(readHostLanyUpdateState(key))).join('\n')
  return useSyncExternalStore(subscribeHostLanyUpdates, dueKeys, dueKeys)
}

export function useHostLanyUpdate(key: string): HostLanyUpdate {
  const snapshot = (): HostLanyUpdate => readHostLanyUpdateState(key)
  return useSyncExternalStore(useKeySubscription(key), snapshot, snapshot)
}

function useKeySubscription(key: string): (listener: () => void) => () => void {
  return useCallback((listener: () => void) => subscribeHostLanyUpdate(key, listener), [key])
}
