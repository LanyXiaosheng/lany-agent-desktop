---
name: orchestration
description: >-
  Run work in separate Lany Agent worker agents and get their results back. Use when
  the user invokes /orchestration, asks for Lany Agent workers or supervision
  (monitor, task DAGs, ask/reply, decision gates), or asks to split,
  parallelize or fan out code changes across agents, worktrees or branches;
  use Lany Agent workers for those. Also use when the work needs a different agent
  (such as Codex from Claude) or its own Lany Agent workspace: "Have Codex (or
  Claude) review this and report back" means a Lany Agent worker of that agent.
  Also use when you are a dispatched worker (a prompt with Task and Dispatch
  IDs: ask, worker_done). Unless the user asks for Lany Agent workers or a named
  agent, searches, reads and research in your workspace stay with your own
  subagents, even in parallel. Use `orca-cli` to hand work off
  with nothing expected back ("hand off", "handover", "give this to another
  agent", "another worktree"), and for terminal control, shell commands,
  worktree management, and reading or waiting on terminals.
---

# Lany Agent Orchestration

This discovery stub loads the version-matched guide from the Lany Agent executable used for this session.

Never substitute a non-Lany Agent subagent tool when the user asked for Lany Agent orchestration.

## Resolve the CLI for this session

Choose the executable once and reuse it for every later command:

- If the `ORCA_CLI_COMMAND` environment variable is set, use its value. Lany Agent exports it
  in sessions it starts when it knows their executable, such as WSL terminals and agent
  chats.
- Otherwise, in a dev checkout whose session exposes `ORCA_DEV_REPO_ROOT`, use `orca-dev`.
- Otherwise, on Linux outside a Lany Agent-managed terminal, use `orca-ide`. Never run bare
  `orca` there — outside Lany Agent's terminals it normally resolves to the
  GNOME Orca screen reader (`/usr/bin/orca`) and starts speech on the user's machine.
- Otherwise, use `orca`.

Below, `ORCA` is a placeholder for the executable you resolved. Substitute it before
running anything; do not create a shell variable or run `ORCA` literally. This works the
same way in POSIX shells, PowerShell, and cmd.exe.

If the selected executable cannot run, report its exact error and stop. Do not fall through
to another executable, which could silently target a different Lany Agent build. Exception: on
Windows, when `ORCA_CLI_COMMAND` or `ORCA_TERMINAL_HANDLE` is set (Lany Agent supplied the
executable), a sandboxed shell that reports it as not recognized or access denied before
Lany Agent itself runs cannot read Lany Agent's install. Re-run that command, and later Lany Agent commands,
with escalated permissions before giving up.

## Load the version-matched guide before running Lany Agent commands

```text
ORCA skills get orchestration
```

That prints the compact, version-matched guide for the exact binary that will handle your
next commands. It covers the normal local coordinator loop and dispatched-worker
obligations. For a conditional action gate such as remote placement, uncertain release
recovery, or expanded DAG work, load only the reference that gate names with
`ORCA skills get orchestration --reference references/<file>.md`
(`--references` lists the names). If that binary rejects `--reference`, run
`ORCA skills get orchestration --full` and read the named bundled reference before acting.

Use the selected executable's `--help` for commands or flags the guide does not cover. A
`runtime_unavailable` error is usually transient while Lany Agent is busy or restarting: wait a few
seconds and retry the command. Before retrying a command that changes something, check whether
it already took effect, and reuse any request ID the error names. `ORCA open` can bring Lany Agent's
window to the front over the user's work, so never run it to retry a failed command. Run it only
when the user asks, or when Lany Agent is really not running: `ORCA status --json` reports
`result.app.running: false` and no `result.app.restarting`, or every command, `ORCA status` included, still cannot connect
after about 30 seconds of retries. If a command fails with `runtime_access_denied`, your
sandbox blocked the connection: re-run it with escalated permissions, and do not run
`ORCA open` or restart Lany Agent. If `skills get` is unknown,
explain that updating Lany Agent restores the guide; use `--help` for read-only discovery and do not
guess unsupported commands.
