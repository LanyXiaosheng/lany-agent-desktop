/** Codex's Windows sandbox account cannot read Lany Agent's install (#49301) or its runtime metadata (#56562),
 *  so its shell cannot run the CLI or reach Lany Agent. `laterCommand` names the command the agent most needs
 *  to keep working, such as worker_done. */
export function windowsSandboxCliEscalationRule(cli: string, laterCommand: string): string {
  return `On Windows, if a sandboxed shell reports \`${cli}\` as not recognized or access denied before Lany Agent itself runs, or \`${cli}\` reports permission denied reading Lany Agent runtime metadata or connecting to Lany Agent, the sandbox cannot reach Lany Agent: re-run that command, and later \`${cli}\` commands including ${laterCommand}, with escalated permissions.`
}
