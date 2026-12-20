import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

// Separate from `lany account` (agent accounts): this is the host's own Lany Agent account.
export const AUTH_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['auth', 'login'],
    summary: "Sign this host's Lany Agent in to your Lany Agent account",
    usage: 'lany auth login [--org <id|name>] [--switch] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'org', 'switch'],
    notes: [
      'Prints a link to open in any browser, and a code. Sign in there, check the page shows the same code, and approve; nothing is pasted back.',
      'The running Lany Agent on this host keeps the sign-in; this command never writes it. Start Lany Agent on this host first.',
      '--switch replaces an account that is already signed in. --org picks the organization when you belong to more than one.'
    ],
    examples: ['lany auth login', 'lany auth login --org Acme', 'lany auth login --switch']
  },
  {
    path: ['auth', 'status'],
    summary: "Show which Lany Agent account this host's Lany Agent is signed in to",
    usage: 'lany auth status [--json]',
    allowedFlags: [...GLOBAL_FLAGS],
    notes: ['Exits 0 when signed in and 1 otherwise.'],
    examples: ['lany auth status']
  },
  {
    path: ['auth', 'logout'],
    summary: "Sign this host's Lany Agent out of its Lany Agent account",
    usage: 'lany auth logout [--json]',
    allowedFlags: [...GLOBAL_FLAGS],
    examples: ['lany auth logout']
  }
]
