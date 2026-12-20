// The Lany Agent web console, where team and admin settings are managed. The desktop only links to it;
// main opens the page in the system browser through a single-use ticket URL from auth.
import type { LanyProfileAuthStatus } from './lany-profiles/lany-profiles'

/** The capability auth sets for accounts that can use the web console. */
export const LANY_CLOUD_CONSOLE_CAPABILITY = 'billing'

const LANY_CLOUD_CONSOLE_SECTIONS = ['home'] as const
export type LanyCloudConsoleSection = (typeof LANY_CLOUD_CONSOLE_SECTIONS)[number]

export type LanyCloudConsoleOpenArgs = { section: LanyCloudConsoleSection }

export type LanyCloudConsoleOpenResult =
  /** `ticketError`: a signed-in desktop's ticket failed or pointed off the allowed origins. */
  | { status: 'opened'; signedIn: boolean; ticketError?: 'failed' | 'rejected' }
  | { status: 'unconfigured' }
  | { status: 'failed'; error: string }

export function isLanyCloudConsoleSection(value: unknown): value is LanyCloudConsoleSection {
  return LANY_CLOUD_CONSOLE_SECTIONS.some((section) => section === value)
}

/** UI only: the console re-checks access server side. */
export function isLanyCloudConsoleAvailable(auth: LanyProfileAuthStatus | null): boolean {
  return (
    auth?.state === 'connected' && auth.capabilities?.flags[LANY_CLOUD_CONSOLE_CAPABILITY] === true
  )
}
