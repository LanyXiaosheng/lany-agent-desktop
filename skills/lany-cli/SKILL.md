---
name: lany-cli
description: >-
  Operate Lany Agent-managed worktrees, folder contexts, terminals, repos, automations, worktree
  comments, and Lany Agent's embedded browser through the `lany` CLI. Use when the user says
  "$lany-cli", "Lany Agent worktree", "child worktree", "spawn codex/claude in a worktree",
  "read/wait/send Lany Agent terminal", "handoff" / "handover" / "give this to another agent",
  "ask/tell/message another agent" (including an agent on a paired Lany Agent server), or
  "Lany Agent browser". Also use for opening, testing, screenshotting, or checking how a local or
  external web page renders while working in Lany Agent, unless the user or project names another
  browser tool; plain HTTP or API calls (curl, fetch) do not need it. Prefer it over raw git
  worktree, ad hoc PTYs, or Computer Use when Lany Agent state is involved. Use Computer Use only
  when a visible window needs GUI control that a CLI, filesystem, or API cannot do.
---

# Lany Agent CLI

This discovery stub loads the version-matched guide from the Lany Agent executable used for this session.

## Resolve the CLI for this session

Choose the executable once and reuse it for every later command:

- If the `LANY_CLI_COMMAND` environment variable is set, use its value.
  Lany Agent exports it in sessions it starts when it knows their executable, such as WSL
  terminals and agent chats.
- Otherwise, in a dev checkout whose session exposes `LANY_DEV_REPO_ROOT`, use `lany-dev`.
- Otherwise, on Linux outside a Lany Agent-managed terminal, use `lany-ide`. Never run bare `lany` there — outside Lany Agent's
  terminals it normally resolves to the GNOME Lany screen reader (`/usr/bin/lany`) and starts
  speech on the user's machine. Only run bare `lany` when it is Lany Agent's CLI.
- Otherwise, use `lany` when the installed Lany Agent provides it; otherwise use `lany`.

Below, `LANY` is a placeholder for the executable you resolved. Substitute it before
running anything; do not create a shell variable or run `LANY` literally. This works the
same way in POSIX shells, PowerShell, and cmd.exe.

If the selected executable cannot run, report its exact error and stop. Do not fall through
to another executable, which could silently target a different Lany Agent build. Exception: on
Windows, when `LANY_CLI_COMMAND` or `LANY_TERMINAL_HANDLE` is set (Lany Agent
supplied the executable), a sandboxed shell that
reports it as not recognized or access denied before Lany Agent itself runs cannot read Lany
Agent's install. Re-run that command, and later Lany Agent commands, with escalated permissions
before giving up.

## Load the version-matched guide before running Lany Agent commands

```text
LANY skills get lany-cli
```

Run `skills get` as shown, without `--json`: `--json` packs the guide into one escaped line.
If your tool cuts the middle out of the guide, read only the missing line range rather than
loading the whole guide again. Prefer `--json` for other commands. Use the selected
executable's `--help` for commands or flags the guide does not cover. A
`runtime_unavailable` error is usually transient while Lany Agent is busy or restarting: wait a
few seconds and retry the command. Before retrying a command that changes something, check
whether it already took effect, and reuse any request ID the error names. `LANY open` can
bring Lany Agent's window to the front over the user's work, so never run it to retry a failed
command. Run it only when the user asks, or when Lany Agent is really not running:
`LANY status --json` reports `result.app.running: false` and no `result.app.restarting`, or every command, `LANY status`
included, still cannot connect after about 30 seconds of retries. If a command fails with
`runtime_access_denied`, your sandbox blocked the connection: re-run it with escalated
permissions, and do not run `LANY open` or restart Lany Agent. If `skills get` is unknown, explain
that updating Lany Agent restores the guide; use `--help` for read-only discovery and do not guess
unsupported commands.
