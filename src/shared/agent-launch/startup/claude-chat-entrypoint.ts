import { overlayEnvironmentVariables } from '../../shell/launch/environment-overlay'

export const CLAUDE_ENTRYPOINT_ENV = 'CLAUDE_CODE_ENTRYPOINT'
const LANY_CLAUDE_CHAT_ENTRYPOINT = 'lany'

/** Only structured chats own this identity; other Claude processes retain their CLI default. */
export function withLanyClaudeChatEntrypoint(
  env: Readonly<Record<string, string>>,
  platform: NodeJS.Platform
): Record<string, string> {
  return overlayEnvironmentVariables(
    env,
    { [CLAUDE_ENTRYPOINT_ENV]: LANY_CLAUDE_CHAT_ENTRYPOINT },
    platform
  )
}
