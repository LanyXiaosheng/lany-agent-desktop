import { join } from 'node:path'
import { getProfileUserDataPath } from '../lany-profiles/profile-storage-paths'

/** `<userData>/mcp-servers`; the host's MCP list is `.lany/bot-tools.json` inside, as in a bot's home. */
export const mcpHostListFolder = (): string => join(getProfileUserDataPath(), 'mcp-servers')
