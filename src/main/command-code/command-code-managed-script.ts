import { buildPosixFormHookPostCommand } from '../agent-hooks/installation/scripts/hook-post-command'
import { LANY_AGENT_HOOKS_DISABLED_ENV } from '../../shared/agent-hook-listener/transport/agent-hook-suppression-env'
import { buildPosixScrubSafeEnvRestoreLines } from '../../shared/agent-hook-listener/transport/agent-hook-scrub-safe-env'
import { buildWindowsAgentHookPostCommand } from '../agent-hooks/installation/commands/windows-agent-hook-post-command'
import {
  WINDOWS_HOOK_ENDPOINT_LOAD_COMMAND,
  buildPosixHookPayloadCapture,
  buildPosixHookSpoolLines,
  buildWindowsHookEnvironmentGuardLines
} from '../agent-hooks/installation/scripts/hook-stdin-contract'

export type CommandCodeManagedScriptTarget = 'local' | 'posix'

export function buildCommandCodeManagedScript(
  target: CommandCodeManagedScriptTarget = 'local'
): string {
  if (target === 'local' && process.platform === 'win32') {
    return [
      '@echo off',
      'setlocal DisableDelayedExpansion',
      `if "%${LANY_AGENT_HOOKS_DISABLED_ENV}%"=="1" exit /b 0`,
      // The pane may still carry a port and token from before Lany Agent restarted.
      WINDOWS_HOOK_ENDPOINT_LOAD_COMMAND,
      'if "%LANY_AGENT_HOOK_TOKEN%"=="" if not "%LANY_AGENT_HOOK_PORT%"=="" call :sourceEndpointByPort',
      ...buildWindowsHookEnvironmentGuardLines(),
      buildWindowsAgentHookPostCommand('command-code'),
      'exit /b 0',
      ':sourceEndpointByPort',
      'if not defined APPDATA exit /b 0',
      // CALL reparses arguments, so pass paths through variables and read the port without a child cmd.
      'set "LANY_COMMAND_CODE_ENDPOINT_DIR=%APPDATA%\\lany-dev\\agent-hooks"',
      'call :scanEndpointDir',
      // Per-worktree profiles live one level down; FOR /R needs a literal root.
      'if not defined LANY_AGENT_HOOK_TOKEN if exist "%APPDATA%\\lany-dev-wt" for /d %%D in ("%APPDATA%\\lany-dev-wt\\*") do (',
      '  set "LANY_COMMAND_CODE_ENDPOINT_DIR=%%~fD\\agent-hooks"',
      '  call :scanEndpointDir',
      ')',
      'set "LANY_COMMAND_CODE_ENDPOINT_DIR=%APPDATA%\\lany\\agent-hooks"',
      'call :scanEndpointDir',
      'exit /b 0',
      ':scanEndpointDir',
      'if defined LANY_AGENT_HOOK_TOKEN exit /b 0',
      'if exist "%LANY_COMMAND_CODE_ENDPOINT_DIR%" for /r "%LANY_COMMAND_CODE_ENDPOINT_DIR%" %%F in (endpoint.cmd) do if exist "%%~fF" (',
      '  set "LANY_COMMAND_CODE_ENDPOINT_FILE=%%~fF"',
      // A candidate can be locked or disappear between enumeration and FOR /F.
      '  call :maybeSourceEndpoint 2>nul',
      ')',
      'exit /b 0',
      ':maybeSourceEndpoint',
      'if defined LANY_AGENT_HOOK_TOKEN exit /b 0',
      'for /f "usebackq tokens=1,* delims==" %%K in ("%LANY_COMMAND_CODE_ENDPOINT_FILE%") do if "%%K"=="set LANY_AGENT_HOOK_PORT" if "%%L"=="%LANY_AGENT_HOOK_PORT%" call "%%LANY_COMMAND_CODE_ENDPOINT_FILE%%" 2>nul',
      'exit /b 0',
      ''
    ].join('\r\n')
  }

  return [
    '#!/bin/sh',
    // Command Code strips TOKEN-named variables from hook env; pane identity survives.
    ...buildPosixScrubSafeEnvRestoreLines(),
    ...buildPosixHookPayloadCapture(),
    `if [ "\${${LANY_AGENT_HOOKS_DISABLED_ENV}:-}" = 1 ]; then exit 0; fi`,
    ...buildPosixHookSpoolLines('command-code'),
    '__lany_read_ancestor_var() {',
    '  __lany_name="$1"',
    '  __lany_pid="${PPID:-}"',
    '  while [ -n "$__lany_pid" ] && [ "$__lany_pid" != "0" ] && [ "$__lany_pid" != "1" ]; do',
    '    __lany_env=""',
    '    if [ -r "/proc/$__lany_pid/environ" ]; then',
    '      __lany_env=$(tr "\\000" "\\n" < "/proc/$__lany_pid/environ" 2>/dev/null)',
    '    fi',
    '    if [ -z "$__lany_env" ]; then',
    '      __lany_env=$(ps eww -p "$__lany_pid" -o command= 2>/dev/null | tr " " "\\n")',
    '    fi',
    // A scrubbed hook may recover identity, but must never cross a background launch.
    `    if printf '%s\\n' "$__lany_env" | grep -qx '${LANY_AGENT_HOOKS_DISABLED_ENV}=1'; then return 1; fi`,
    '    __lany_value=$(printf "%s\\n" "$__lany_env" | sed -n "s/^${__lany_name}=//p" | head -n 1)',
    '    if [ -n "$__lany_value" ]; then',
    '      printf "%s\\n" "$__lany_value"',
    '      return 0',
    '    fi',
    '    __lany_pid=$(ps -o ppid= -p "$__lany_pid" 2>/dev/null | tr -d " ")',
    '  done',
    '  return 1',
    '}',
    '__lany_fill_token_from_ancestor() {',
    '  __lany_value=$(__lany_read_ancestor_var LANY_AGENT_HOOK_TOKEN) || return 0',
    '  [ -n "$__lany_value" ] && export "LANY_AGENT_HOOK_TOKEN=$__lany_value"',
    '}',
    '__lany_endpoint_value() {',
    '  __lany_endpoint_name="$1"',
    '  __lany_endpoint_path="$2"',
    '  sed -n "s/^${__lany_endpoint_name}=//p" "$__lany_endpoint_path" 2>/dev/null | head -n 1',
    '}',
    '__lany_fill_from_endpoint_file() {',
    '  __lany_endpoint_path="$1"',
    '  [ -r "$__lany_endpoint_path" ] || return 0',
    '  __lany_endpoint_port=$(__lany_endpoint_value LANY_AGENT_HOOK_PORT "$__lany_endpoint_path")',
    '  if [ -n "${LANY_AGENT_HOOK_PORT:-}" ] && [ -n "$__lany_endpoint_port" ] && [ "$__lany_endpoint_port" != "$LANY_AGENT_HOOK_PORT" ]; then',
    '    if [ "$__lany_endpoint_path" = "${LANY_AGENT_HOOK_ENDPOINT:-}" ]; then LANY_AGENT_HOOK_ENDPOINT=; fi',
    '    return 0',
    '  fi',
    '  for __lany_endpoint_name in LANY_AGENT_HOOK_PORT LANY_AGENT_HOOK_TOKEN LANY_AGENT_HOOK_ENV LANY_AGENT_HOOK_VERSION; do',
    '    eval "__lany_current=\\${$__lany_endpoint_name:-}"',
    '    [ -z "$__lany_current" ] || continue',
    '    __lany_endpoint_value=$(__lany_endpoint_value "$__lany_endpoint_name" "$__lany_endpoint_path")',
    '    [ -n "$__lany_endpoint_value" ] && export "$__lany_endpoint_name=$__lany_endpoint_value"',
    '  done',
    '}',
    'if [ -n "$LANY_AGENT_HOOK_ENDPOINT" ] && [ -r "$LANY_AGENT_HOOK_ENDPOINT" ]; then',
    '  __lany_fill_from_endpoint_file "$LANY_AGENT_HOOK_ENDPOINT"',
    'fi',
    '# Recover stripped token metadata by matching the preserved loopback port.',
    'if [ -z "$LANY_AGENT_HOOK_TOKEN" ] && [ -n "$LANY_AGENT_HOOK_PORT" ]; then',
    '  for endpoint in \\',
    '    "$HOME/Library/Application Support/lany-dev/agent-hooks"/*/endpoint.env \\',
    '    "$HOME/Library/Application Support/lany-dev/agent-hooks/endpoint.env" \\',
    '    "${XDG_CONFIG_HOME:-$HOME/.config}/lany-dev/agent-hooks"/*/endpoint.env \\',
    '    "${XDG_CONFIG_HOME:-$HOME/.config}/lany-dev/agent-hooks/endpoint.env" \\',
    '    "$HOME/Library/Application Support/lany-dev-wt"/*/agent-hooks/*/endpoint.env \\',
    '    "${XDG_CONFIG_HOME:-$HOME/.config}/lany-dev-wt"/*/agent-hooks/*/endpoint.env \\',
    '    "$HOME/Library/Application Support/lany/agent-hooks/endpoint.env" \\',
    '    "${XDG_CONFIG_HOME:-$HOME/.config}/lany/agent-hooks/endpoint.env"; do',
    '    [ -r "$endpoint" ] || continue',
    '    endpoint_port=$(sed -n "s/^LANY_AGENT_HOOK_PORT=//p" "$endpoint" | head -n 1)',
    '    if [ "$endpoint_port" = "$LANY_AGENT_HOOK_PORT" ]; then',
    '      __lany_fill_from_endpoint_file "$endpoint"',
    '      LANY_AGENT_HOOK_ENDPOINT="$endpoint"',
    '      break',
    '    fi',
    '  done',
    'fi',
    // Last resort for hosts without an endpoint file: read only the token from the parent TUI.
    'if [ -z "$LANY_AGENT_HOOK_TOKEN" ] && [ -n "$LANY_PANE_KEY" ] && [ -n "$LANY_AGENT_HOOK_PORT" ]; then',
    '  LANY_AGENT_HOOK_ENDPOINT=',
    '  __lany_fill_token_from_ancestor',
    'fi',
    'if [ -z "$LANY_AGENT_HOOK_PORT" ] || [ -z "$LANY_AGENT_HOOK_TOKEN" ] || [ -z "$LANY_PANE_KEY" ]; then',
    '  spool_hook_event',
    '  exit 0',
    'fi',
    // Bound stalled posts and keep payloads and tokens off curl argv.
    ...buildPosixFormHookPostCommand({
      pathname: '/hook/command-code',
      includeLaunchToken: true,
      dataUrlencodeFields: [
        'paneKey=${LANY_PANE_KEY}',
        'tabId=${LANY_TAB_ID}',
        'worktreeId=${LANY_WORKTREE_ID}',
        'env=${LANY_AGENT_HOOK_ENV}',
        'version=${LANY_AGENT_HOOK_VERSION}'
      ],
      suffix: ' >/dev/null 2>&1 || spool_hook_event'
    }),
    'exit 0',
    ''
  ].join('\n')
}
