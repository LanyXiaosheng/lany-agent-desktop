import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

export const PORTS_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['ports'],
    summary: 'List the listening ports Lany Agent detected for a workspace',
    usage: 'lany ports [--worktree <selector>] [--all] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'worktree', 'all'],
    notes: [
      'Defaults to the Lany Agent workspace that contains the current directory.',
      'Scans the host the workspace runs on and lists the ports Lany Agent tied to it, by process working directory (match=cwd) or command line (match=command).',
      '--all lists every listener found on that host, including other workspaces and processes Lany Agent could not tie to one. A native folder workspace needs --all, because Lany Agent does not tie ports to folders.',
      'url is the address the dev server printed in a Lany Agent terminal; it is missing when Lany Agent did not see one.'
    ],
    examples: [
      'lany ports',
      'lany ports --worktree branch:feature/login --json',
      'lany ports --all',
      "lany ports --json | jq -r '.result.ports[0].advertisedUrl'"
    ]
  }
]
