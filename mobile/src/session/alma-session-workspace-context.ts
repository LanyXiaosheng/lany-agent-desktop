import { createContext } from 'react'

export type AlmaSessionWorkspaceInfo = {
  workspaceName: string
  tabCount: number
  isBotChat: boolean
  onOpenTabs: () => void
}

/**
 * Provides workspace name, tab count, and sidebar toggle to the chat's floating status strip
 * (`⬡ workspace · N 条线程 >`) without prop-drilling through the overlay stack.
 */
export const AlmaSessionWorkspaceContext = createContext<AlmaSessionWorkspaceInfo | null>(null)
