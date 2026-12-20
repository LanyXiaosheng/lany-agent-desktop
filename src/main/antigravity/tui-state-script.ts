import { ANTIGRAVITY_TUI_CONVERSATION_EVENT } from '../../shared/agent-hook-listener/providers/antigravity/antigravity-event-rules'
import { AGENT_HOOK_METADATA_CACHE_DIR } from '../../shared/agent-hook-listener/transport/agent-hook-spool'
import { WINDOWS_NATIVE_HOOK_EXECUTABLE_NAME } from '../agent-hooks/installation/commands/windows-native-hook-executable'
import { buildPosixFormHookPostCommand } from '../agent-hooks/installation/scripts/hook-post-command'
import { buildHookProcessCapture } from '../agent-hooks/installation/scripts/hook-process-capture'
import {
  buildWindowsHookEnvironmentGuardLines,
  WINDOWS_HOOK_ENDPOINT_LOAD_COMMAND
} from '../agent-hooks/installation/scripts/hook-stdin-contract'

const ANTIGRAVITY_NATIVE_HANDLED_EXIT_CODE = 17

// Report idle TUI conversation switches (/resume, /clear) silently so agy leaves title/statusLine untouched.
export function getAntigravityTuiStateScript(
  target: 'local' | 'posix' = 'local',
  windowsRuntimePath = process.execPath
): string {
  if (target === 'local' && process.platform === 'win32') {
    return [
      '@echo off',
      'setlocal DisableDelayedExpansion',
      'if "%LANY_PANE_KEY%"=="" exit /b 0',
      `set "LANY_ANTIGRAVITY_EVENT=${ANTIGRAVITY_TUI_CONVERSATION_EVENT}"`,
      WINDOWS_HOOK_ENDPOINT_LOAD_COMMAND,
      ...buildWindowsHookEnvironmentGuardLines(),
      `if exist "%~dp0${WINDOWS_NATIVE_HOOK_EXECUTABLE_NAME}" (`,
      `  "%~dp0${WINDOWS_NATIVE_HOOK_EXECUTABLE_NAME}" antigravity >nul 2>nul`,
      `  if errorlevel ${ANTIGRAVITY_NATIVE_HANDLED_EXIT_CODE} if not errorlevel ${ANTIGRAVITY_NATIVE_HANDLED_EXIT_CODE + 1} exit /b 0`,
      '  if not errorlevel 0 exit /b 0',
      ')',
      'set "ELECTRON_RUN_AS_NODE=1"',
      'set "BUN_BE_BUN=1"',
      'set "BUN_OPTIONS="',
      `if not defined LANY_AGENT_HOOK_NODE set "LANY_AGENT_HOOK_NODE=${windowsRuntimePath.replaceAll('%', '%%')}"`,
      'pushd "%~dp0" >nul 2>nul || exit /b 0',
      '"%LANY_AGENT_HOOK_NODE%" "%~dp0antigravity-hook-post.cjs" >nul 2>nul',
      'popd >nul 2>nul',
      'exit /b 0',
      ''
    ].join('\r\n')
  }

  return [
    '#!/bin/sh',
    '[ -n "${LANY_PANE_KEY:-}" ] || exit 0',
    'payload=',
    'while IFS= read -r lany_line || [ -n "$lany_line" ]; do payload="${payload}${lany_line}"; [ "${#payload}" -le 65536 ] || exit 0; done',
    'case "$payload" in *\'"agent_state":"idle"\'*|*\'"agent_state": "idle"\'*) ;; *) exit 0 ;; esac',
    'lany_conv_id=',
    'case "$payload" in *\'"conversation_id":"\'*) lany_conv_id=${payload#*\'"conversation_id":"\'} ; lany_conv_id=${lany_conv_id%%\'"\'*} ;; *\'"conversation_id": "\'*) lany_conv_id=${payload#*\'"conversation_id": "\'} ; lany_conv_id=${lany_conv_id%%\'"\'*} ;; esac',
    'case "$lany_conv_id" in [0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]-[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]-[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]-[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]-[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]) ;; *) exit 0 ;; esac',
    '[ -n "$LANY_AGENT_HOOK_ENDPOINT" ] && [ -r "$LANY_AGENT_HOOK_ENDPOINT" ] && . "$LANY_AGENT_HOOK_ENDPOINT" 2>/dev/null || :',
    '[ -n "$LANY_AGENT_HOOK_PORT" ] && [ -n "$LANY_AGENT_HOOK_TOKEN" ] || exit 0',
    'lany_stamp_file=',
    'lany_stamp_val="${LANY_AGENT_HOOK_PORT}:${LANY_HOOK_AGENT_PID:-}:${lany_conv_id}"',
    'if [ -r "${LANY_AGENT_HOOK_ENDPOINT:-}" ]; then',
    '  lany_stamp_id=$LANY_PANE_KEY',
    '  while :; do case "$lany_stamp_id" in *[/:]*) lany_stamp_id="${lany_stamp_id%%[/:]*}_${lany_stamp_id#*[/:]}" ;; *) break ;; esac; done',
    '  case "$lany_stamp_id" in',
    "    ''|*[!A-Za-z0-9._-]*) ;;",
    '    *)',
    `      lany_stamp_dir="\${LANY_AGENT_HOOK_ENDPOINT%/*}/${AGENT_HOOK_METADATA_CACHE_DIR}"`,
    '      lany_stamp_file="${lany_stamp_dir}/agy-conv-${lany_stamp_id}"',
    '      lany_stamp_prev=',
    '      [ -r "$lany_stamp_file" ] && IFS= read -r lany_stamp_prev <"$lany_stamp_file" 2>/dev/null || :',
    '      [ "$lany_stamp_prev" = "$lany_stamp_val" ] && exit 0 ;;',
    '  esac',
    'fi',
    ...buildHookProcessCapture(),
    `LANY_ANTIGRAVITY_EVENT=${ANTIGRAVITY_TUI_CONVERSATION_EVENT}`,
    'payload="{\\"conversation_id\\":\\"${lany_conv_id}\\",\\"agent_state\\":\\"idle\\"}"',
    ...buildPosixFormHookPostCommand({
      pathname: '/hook/antigravity',
      includeLaunchToken: true,
      dataUrlencodeFields: [
        'paneKey=${LANY_PANE_KEY}',
        'tabId=${LANY_TAB_ID}',
        'worktreeId=${LANY_WORKTREE_ID}',
        'env=${LANY_AGENT_HOOK_ENV}',
        'version=${LANY_AGENT_HOOK_VERSION}',
        'hook_event_name=${LANY_ANTIGRAVITY_EVENT}',
        'agentProcess=${lany_agent_process}',
        'tmuxPane=${lany_tmux_pane}'
      ],
      failOnHttpError: true,
      suffix: ' >/dev/null 2>&1'
    }),
    'if [ "$?" -eq 0 ] && [ -n "$lany_stamp_file" ]; then',
    '  [ -d "$lany_stamp_dir" ] || mkdir -m 700 "$lany_stamp_dir" 2>/dev/null || :',
    '  umask 077',
    '  printf \'%s\\n\' "$lany_stamp_val" >"${lany_stamp_file}.$$" 2>/dev/null && mv -f "${lany_stamp_file}.$$" "$lany_stamp_file" 2>/dev/null || rm -f "${lany_stamp_file}.$$" 2>/dev/null',
    'fi',
    'exit 0',
    ''
  ].join('\n')
}
