import { createContext, useContext } from 'react'

/**
 * True inside Alma Personal Home 1-on-1 companion chat.
 * Enables Real Alma IM aesthetics: crisp white hairline assistant bubbles,
 * soft porcelain gray user bubbles, quiet hidden tool/memory chatter,
 * and a sleek single-row floating pill composer when idle.
 */
export const AlmaPersonalImModeContext = createContext(false)

export function useAlmaPersonalImMode(): boolean {
  return useContext(AlmaPersonalImModeContext)
}

/** True when a settled turn-status line should stay hidden inside Alma 1v1 IM chat. */
export function isAlmaQuietTurnStatus(
  isAlmaIm: boolean,
  live: boolean,
  workedSeconds: number | null | undefined,
  verdict: string | undefined,
  expanded: boolean | undefined
): boolean {
  return isAlmaIm && !live && workedSeconds != null && verdict !== 'failure' && !expanded
}
