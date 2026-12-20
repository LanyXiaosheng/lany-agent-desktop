import {
  WINDOWS_CLAUDE_BACKGROUND_JOB_GUARD,
  buildPosixClaudeBackgroundJobGuardLines
} from '../../agent-hooks/installation/scripts/claude-background-job-guard'
import { buildPosixFormHookPostCommand } from '../../agent-hooks/installation/scripts/hook-post-command'
import {
  WINDOWS_HOOK_ENDPOINT_LOAD_COMMAND,
  WINDOWS_HOOK_STDIN_READER
} from '../../agent-hooks/installation/scripts/hook-stdin-contract'
import {
  CLAUDE_STATUSLINE_MIN_POST_INTERVAL_SECONDS,
  CLAUDE_STATUSLINE_PATHNAME
} from '../../../shared/agent-usage/rate-limits/claude-statusline-rate-limits'
import { wrapWindowsDirectCmdHookCommand } from '../../agent-hooks/installation/commands/windows-direct-cmd-hook-command'
import { getManagedCommand } from './hook-settings'

const STATUSLINE_CLEANUP_LABEL = 'lany_statusline_cleanup'
const STATUSLINE_PROBE_LABEL = 'lany_statusline_probe'

// PowerShell needs a bare safe path; unsafe paths keep runtime HOME to avoid per-tick PowerShell spawns.
export function getManagedStatusLineCommand(scriptPath: string): string {
  return (
    (process.platform === 'win32' ? wrapWindowsDirectCmdHookCommand(scriptPath) : null) ??
    getManagedCommand(scriptPath)
  )
}

// Forward live usage without OAuth polling; emit no stdout to preserve the terminal statusline.
export function getManagedStatusLineScript(target: 'local' | 'posix' = 'local'): string {
  if (target === 'local' && process.platform === 'win32') {
    return [
      '@echo off',
      'setlocal DisableDelayedExpansion',
      WINDOWS_CLAUDE_BACKGROUND_JOB_GUARD,
      // Endpoint refresh never sets the pane key, so this guard can precede stdin capture.
      'if "%LANY_PANE_KEY%"=="" exit /b 0',
      // UUID suffixes and sanitized legacy delimiters keep filenames safe.
      'set "LANY_STATUSLINE_PANE_ID=%LANY_PANE_KEY:~-36%"',
      'set "LANY_STATUSLINE_PANE_ID=%LANY_STATUSLINE_PANE_ID::=_%"',
      // Buffer before spawning curl; per-pane names avoid same-second %RANDOM% collisions.
      'set "LANY_STATUSLINE_PAYLOAD_FILE=%TEMP%\\lany-claude-statusline-%LANY_STATUSLINE_PANE_ID%.tmp"',
      `${WINDOWS_HOOK_STDIN_READER} >"%LANY_STATUSLINE_PAYLOAD_FILE%" 2>nul`,
      // Builtin throttling avoids findstr and curl spawns on streaming ticks.
      'set "LANY_STATUSLINE_STAMP_FILE=%TEMP%\\lany-claude-statusline-last-%LANY_STATUSLINE_PANE_ID%.tmp"',
      'set "LANY_STATUSLINE_NOW="',
      'set "LANY_STATUSLINE_TIME=%TIME: =0%"',
      'for /f "tokens=1-3 delims=:.," %%a in ("%LANY_STATUSLINE_TIME%") do set /a "LANY_STATUSLINE_NOW=(1%%a %% 100)*3600+(1%%b %% 100)*60+(1%%c %% 100)" 2>nul',
      'set "LANY_STATUSLINE_LAST="',
      'set "LANY_STATUSLINE_ELAPSED="',
      'if exist "%LANY_STATUSLINE_STAMP_FILE%" set /p LANY_STATUSLINE_LAST=<"%LANY_STATUSLINE_STAMP_FILE%"',
      'if defined LANY_STATUSLINE_LAST for /f "delims=0123456789" %%d in ("%LANY_STATUSLINE_LAST%") do set "LANY_STATUSLINE_LAST="',
      'if defined LANY_STATUSLINE_NOW if defined LANY_STATUSLINE_LAST set /a "LANY_STATUSLINE_ELAPSED=LANY_STATUSLINE_NOW-LANY_STATUSLINE_LAST" 2>nul',
      `if not defined LANY_STATUSLINE_ELAPSED goto :${STATUSLINE_PROBE_LABEL}`,
      `if %LANY_STATUSLINE_ELAPSED% GEQ 0 if %LANY_STATUSLINE_ELAPSED% LSS ${CLAUDE_STATUSLINE_MIN_POST_INTERVAL_SECONDS} goto :${STATUSLINE_CLEANUP_LABEL}`,
      `:${STATUSLINE_PROBE_LABEL}`,
      // Non-subscriber payloads lack rate_limits; skip their endpoint lookup and curl spawn.
      // Escaped quotes match the JSON key, avoiding false matches in paths.
      '"%SystemRoot%\\System32\\findstr.exe" /c:\\"rate_limits\\" "%LANY_STATUSLINE_PAYLOAD_FILE%" >nul 2>nul',
      `if errorlevel 1 goto :${STATUSLINE_CLEANUP_LABEL}`,
      // Refresh stale endpoint coordinates after Lany Agent restarts, falling back to PTY env.
      WINDOWS_HOOK_ENDPOINT_LOAD_COMMAND,
      `if "%LANY_AGENT_HOOK_PORT%"=="" goto :${STATUSLINE_CLEANUP_LABEL}`,
      `if "%LANY_AGENT_HOOK_TOKEN%"=="" goto :${STATUSLINE_CLEANUP_LABEL}`,
      // Stamp only eligible posts so skipped ticks never postpone the next post.
      'if defined LANY_STATUSLINE_NOW (>"%LANY_STATUSLINE_STAMP_FILE%" echo %LANY_STATUSLINE_NOW%)',
      // An always-defined field posts empty configDir when unset, rather than a literal %VAR%.
      'set "LANY_STATUSLINE_CONFIG_DIR_FIELD=configDir="',
      'if defined CLAUDE_CONFIG_DIR set "LANY_STATUSLINE_CONFIG_DIR_FIELD=configDir=%CLAUDE_CONFIG_DIR%"',
      'set "LANY_HOOK_CURL_CFG="',
      'if defined LANY_AGENT_HOOK_CURL_CONFIG if exist "%LANY_AGENT_HOOK_CURL_CONFIG%" set "LANY_HOOK_CURL_CFG=%LANY_AGENT_HOOK_CURL_CONFIG%"',
      'if defined LANY_HOOK_CURL_CFG (',
      [
        '  "%SystemRoot%\\System32\\curl.exe" -sS -X POST',
        `"http://127.0.0.1:%LANY_AGENT_HOOK_PORT%${CLAUDE_STATUSLINE_PATHNAME}"`,
        '--connect-timeout 0.5 --max-time 1.5 --noproxy "127.0.0.1"',
        '-H "Content-Type: application/x-www-form-urlencoded"',
        '-K "%LANY_HOOK_CURL_CFG%"',
        '--data-urlencode "paneKey=%LANY_PANE_KEY%"',
        '--data-urlencode "%LANY_STATUSLINE_CONFIG_DIR_FIELD%"',
        '--data-urlencode "env=%LANY_AGENT_HOOK_ENV%"',
        '--data-urlencode "version=%LANY_AGENT_HOOK_VERSION%"',
        '--data-urlencode "payload@%LANY_STATUSLINE_PAYLOAD_FILE%"',
        '>nul 2>&1'
      ].join(' '),
      ') else (',
      [
        '  "%SystemRoot%\\System32\\curl.exe" -sS -X POST',
        `"http://127.0.0.1:%LANY_AGENT_HOOK_PORT%${CLAUDE_STATUSLINE_PATHNAME}"`,
        '--connect-timeout 0.5 --max-time 1.5 --noproxy "127.0.0.1"',
        '-H "Content-Type: application/x-www-form-urlencoded"',
        '-H "X-Lany-Agent-Hook-Token: %LANY_AGENT_HOOK_TOKEN%"',
        '--data-urlencode "paneKey=%LANY_PANE_KEY%"',
        '--data-urlencode "%LANY_STATUSLINE_CONFIG_DIR_FIELD%"',
        '--data-urlencode "env=%LANY_AGENT_HOOK_ENV%"',
        '--data-urlencode "version=%LANY_AGENT_HOOK_VERSION%"',
        '--data-urlencode "payload@%LANY_STATUSLINE_PAYLOAD_FILE%"',
        '>nul 2>&1'
      ].join(' '),
      ')',
      `:${STATUSLINE_CLEANUP_LABEL}`,
      'del "%LANY_STATUSLINE_PAYLOAD_FILE%" >nul 2>nul',
      'exit /b 0',
      ''
    ].join('\r\n')
  }

  return [
    '#!/bin/sh',
    // Builtin capture avoids per-tick cat spawns.
    'payload=',
    'while IFS= read -r lany_statusline_line || [ -n "$lany_statusline_line" ]; do',
    '  payload="${payload}${lany_statusline_line}\n"',
    'done',
    'payload=${payload%?}',
    'if [ -z "$payload" ]; then',
    '  exit 0',
    'fi',
    ...buildPosixClaudeBackgroundJobGuardLines(),
    // Non-subscriber payloads lack rate_limits; avoid spawning curl for them.
    'case "$payload" in',
    '  *\'"rate_limits"\'*) ;;',
    '  *) exit 0 ;;',
    'esac',
    'if [ -n "$LANY_AGENT_HOOK_ENDPOINT" ] && [ -r "$LANY_AGENT_HOOK_ENDPOINT" ]; then',
    '  . "$LANY_AGENT_HOOK_ENDPOINT" 2>/dev/null || :',
    'fi',
    'if [ -z "$LANY_AGENT_HOOK_PORT" ] || [ -z "$LANY_AGENT_HOOK_TOKEN" ] || [ -z "$LANY_PANE_KEY" ]; then',
    '  exit 0',
    'fi',
    // The stable leaf UUID excludes path-unsafe and overlong tab IDs.
    'lany_statusline_pane_id=${LANY_PANE_KEY##*:}',
    // Legacy numeric leaf IDs were tab-local; include a safe tab ID to isolate their stamps.
    'case "$lany_statusline_pane_id" in',
    "  ''|*[!0-9]*) ;;",
    '  *)',
    '    lany_statusline_tab_id=${LANY_PANE_KEY%:*}',
    '    case "$lany_statusline_tab_id" in',
    "      ''|*[!A-Za-z0-9._-]*) ;;",
    '      *) lany_statusline_pane_id="${lany_statusline_tab_id}_${lany_statusline_pane_id}" ;;',
    '    esac',
    '    ;;',
    'esac',
    'lany_statusline_stamp="${TMPDIR:-/tmp}/lany-claude-statusline-last-${lany_statusline_pane_id}"',
    // Use the payload clock to avoid per-tick date spawns; fall back if the schema changes.
    'lany_statusline_now=',
    'case "$payload" in',
    '  *\'"total_duration_ms"\'*)',
    '    lany_statusline_duration=${payload#*\'"total_duration_ms"\'}',
    '    lany_statusline_duration=${lany_statusline_duration#*:}',
    '    lany_statusline_duration=${lany_statusline_duration#"${lany_statusline_duration%%[![:space:]]*}"}',
    '    lany_statusline_duration=${lany_statusline_duration%%[!0-9]*}',
    '    case "$lany_statusline_duration" in',
    '      0|[1-9]|[1-9][0-9]*)',
    '        if [ "${#lany_statusline_duration}" -le 15 ]; then',
    '          lany_statusline_now=$((lany_statusline_duration / 1000))',
    '        fi',
    '        ;;',
    '    esac',
    '    ;;',
    'esac',
    'if [ -z "$lany_statusline_now" ]; then',
    '  lany_statusline_now=$(date +%s 2>/dev/null) || lany_statusline_now=',
    'fi',
    // Canonical decimals avoid fatal dash octal errors (008); malformed stamps must fail open.
    'case "$lany_statusline_now" in 0|[1-9]|[1-9][0-9]*) ;; *) lany_statusline_now= ;; esac',
    'if [ -n "$lany_statusline_now" ] && [ -f "$lany_statusline_stamp" ]; then',
    '  lany_statusline_last=',
    '  IFS= read -r lany_statusline_last <"$lany_statusline_stamp" 2>/dev/null || :',
    '  case "$lany_statusline_last" in 0|[1-9]|[1-9][0-9]*) ;; *) lany_statusline_last= ;; esac',
    '  if [ "${#lany_statusline_last}" -gt 15 ]; then lany_statusline_last=; fi',
    '  if [ -n "$lany_statusline_last" ]; then',
    '    lany_statusline_elapsed=$((lany_statusline_now - lany_statusline_last))',
    `    if [ "$lany_statusline_elapsed" -ge 0 ] && [ "$lany_statusline_elapsed" -lt ${CLAUDE_STATUSLINE_MIN_POST_INTERVAL_SECONDS} ]; then`,
    '      exit 0',
    '    fi',
    '  fi',
    'fi',
    'if [ -n "$lany_statusline_now" ]; then',
    '  printf \'%s\' "$lany_statusline_now" >"$lany_statusline_stamp" 2>/dev/null || :',
    'fi',
    ...buildPosixFormHookPostCommand({
      pathname: CLAUDE_STATUSLINE_PATHNAME,
      dataUrlencodeFields: [
        'paneKey=${LANY_PANE_KEY}',
        'configDir=${CLAUDE_CONFIG_DIR}',
        'env=${LANY_AGENT_HOOK_ENV}',
        'version=${LANY_AGENT_HOOK_VERSION}'
      ],
      suffix: ' >/dev/null 2>&1 || true'
    }),
    'exit 0',
    ''
  ].join('\n')
}
