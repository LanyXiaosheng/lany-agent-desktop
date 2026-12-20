---
name: lany-emulator
description: >-
  iOS Simulator control from inside Lany Agent, with the live device view in Lany Agent's
  emulator pane. Use when driving a booted Apple Simulator on macOS: taps,
  gestures, typing, hardware buttons, rotation, and the accessibility tree, or
  when an iOS change needs simulator evidence. For an Android device or emulator
  use the Android emulator skill; build and install the app with xcodebuild or
  simctl first.
license: Apache-2.0
---

# Lany Agent Emulator

This discovery stub loads the version-matched guide from the Lany Agent executable used for this session.

Prefer Lany Agent over raw `serve-sim` or direct `simctl` for simulator control inside Lany Agent; it
handles device scoping, helper lifecycle, and worktree context.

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
LANY skills get lany-emulator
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
