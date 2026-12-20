import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'
import { LOCAL_COMMAND_FLAGS } from '../arguments/args'

export const AGENT_HOOK_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['agent', 'hooks', 'prepare-codex'],
    summary: "Prepare a WSL pane's Lany Agent-managed Codex home before a shell launch",
    usage: 'lany agent hooks prepare-codex',
    allowedFlags: [...LOCAL_COMMAND_FLAGS]
  },
  {
    path: ['agent', 'hooks', 'status'],
    summary:
      'Show whether Lany Agent-managed agent status hooks are enabled locally and on SSH hosts',
    usage: 'lany agent hooks status [--environment <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS],
    examples: [
      'lany agent hooks status',
      'lany agent hooks status --environment my-ssh-host',
      'lany agent hooks status --json'
    ]
  },
  {
    path: ['agent', 'hooks', 'off'],
    summary: 'Disable Lany Agent-managed agent status hooks and remove local hook entries',
    usage: 'lany agent hooks off [--json]',
    allowedFlags: [...LOCAL_COMMAND_FLAGS],
    examples: ['lany agent hooks off']
  },
  {
    path: ['agent', 'hooks', 'on'],
    summary: 'Enable Lany Agent-managed agent status hooks',
    usage: 'lany agent hooks on [--json]',
    allowedFlags: [...LOCAL_COMMAND_FLAGS],
    examples: ['lany agent hooks on']
  }
]
