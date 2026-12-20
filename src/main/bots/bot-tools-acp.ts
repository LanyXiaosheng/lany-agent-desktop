// An ACP agent's bot tools reach it as the `mcpServers` of the session it opens or reopens, sent over
// stdin, so they need no folder trust or config file, and a session started anywhere else never sees them.
import type { McpServer } from '../acp/generated/acp-protocol.generated'
import { acpMcpServer, withAbsoluteMcpCommands } from '../acp/launch/acp-mcp-server'
import { wrapAntigravityAcpMcpServers } from '../antigravity/antigravity-acp-mcp-servers'
import type { SessionMcpTools } from '../mcp-servers/session-mcp-tools'
import { mcpServerSetKey } from '../mcp-servers/mcp-server-set-key'

export function acpBotMcpServers(tools: SessionMcpTools): McpServer[] {
  return tools.servers.map(acpMcpServer)
}

/** A launch's servers: Lany Agent's (none when its tools are off) beside the agent's own, Lany Agent's winning
 *  a shared name. `toolsKey` keys only Lany Agent's; none when the agent's own couldn't be read (`ownRead`
 *  false: their names decide which of Lany Agent's it gets), so no launch compares an unknown set. */
export async function acpLaunchServers(
  tools: SessionMcpTools,
  own: readonly McpServer[],
  toolsOff: unknown,
  ownRead: boolean,
  launchContext?: {
    agent: string
    dataDirectory: string
    /** `AcpLaunchSpec.absoluteMcpCommands`: the child environment and session folder each stdio
     *  command is resolved from. */
    absoluteCommandsIn?: { env: Readonly<Record<string, string>>; cwd: string }
  }
): Promise<{ mcpServers: McpServer[]; lanyMcpServerNames: string[]; toolsKey?: string }> {
  const rawLany = toolsOff ? [] : acpBotMcpServers(tools)
  const lany = launchContext
    ? await wrapAntigravityAcpMcpServers(
        launchContext.agent,
        rawLany,
        launchContext.dataDirectory,
        {
          botId: tools.botId
        }
      )
    : rawLany
  const lanyNames = new Set(rawLany.map((bot) => bot.name))
  const ownKept = own.filter((one) => !lanyNames.has(one.name))
  const absolute = launchContext?.absoluteCommandsIn
  const deliveredLany = absolute
    ? await withAbsoluteMcpCommands(lany, absolute.env, absolute.cwd)
    : lany
  const deliveredOwn = absolute
    ? await withAbsoluteMcpCommands(ownKept, absolute.env, absolute.cwd)
    : ownKept
  const mcpServers = [...deliveredLany, ...deliveredOwn]
  // The names as stored, so a PATH change alone never reads as different tools.
  return {
    mcpServers,
    lanyMcpServerNames: deliveredLany.map((server) => server.name),
    ...(ownRead ? { toolsKey: await mcpServerSetKey(lany) } : {})
  }
}
