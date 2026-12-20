import type { AgentHookSource } from '../../../../shared/agent-hook-listener/transport/agent-hook-relay'
import { LANY_HOOK_RAW_JSON_TRANSPORT } from '../../../../shared/agent-hook-listener/configuration/agent-hook-types'
import { AGENT_HOOK_METADATA_CACHE_DIR } from '../../../../shared/agent-hook-listener/transport/agent-hook-spool'
import {
  escapeCurlConfigValueLines,
  posixCurlCommand,
  resolveCurlFdLine,
  resolveEndpointCurlConfigLines
} from './posix-hook-curl-config'

export {
  buildPosixFormHookPostCommand,
  posixCurlCommand,
  type PosixFormHookPostOptions
} from './posix-hook-curl-config'

const PACK_HOOK_METADATA = `printf '%s\\037%s\\037%s\\037%s\\037%s\\037%s' "$LANY_PANE_KEY" "$LANY_TAB_ID" "$LANY_AGENT_LAUNCH_TOKEN" "$LANY_WORKTREE_ID" "$LANY_AGENT_HOOK_ENV" "$LANY_AGENT_HOOK_VERSION" | base64 | tr -d '\\n'`

/** Defines the pane's file in the endpoint's metadata cache: `lany_hook_cache_file` names it,
 *  `lany_hook_cache_read` reads its two lines (packed header, agent process) and `lany_hook_cache_write`
 *  replaces it; and `lany_hook_pack_metadata`, which reuses the packed header and sibling `.curl` config
 *  while every input matches. */
export function buildPosixHookMetadataCacheLines(): string[] {
  return [
    'lany_hook_cache_file() {',
    '  lany_hook_cache_path=',
    // A stale variable must not create state for an absent Lany Agent installation.
    '  [ -r "${LANY_AGENT_HOOK_ENDPOINT:-}" ] || return 1',
    '  lany_hook_cache_id=$LANY_PANE_KEY',
    // Name it like the spool file, which may sit on a Windows drive under WSL.
    '  while :; do case "$lany_hook_cache_id" in *[/:]*) lany_hook_cache_id="${lany_hook_cache_id%%[/:]*}_${lany_hook_cache_id#*[/:]}" ;; *) break ;; esac; done',
    `  lany_hook_cache_path="\${LANY_AGENT_HOOK_ENDPOINT%/*}/${AGENT_HOOK_METADATA_CACHE_DIR}/pane-$lany_hook_cache_id"`,
    '}',
    // Older scripts read only the first line, and rewrite the file without the second.
    'lany_hook_cache_read() {',
    '  lany_hook_cache_line= lany_hook_cache_agent=',
    '  [ -r "$lany_hook_cache_path" ] || return 0',
    '  { IFS= read -r lany_hook_cache_line; IFS= read -r lany_hook_cache_agent; } 2>/dev/null < "$lany_hook_cache_path"',
    '}',
    'lany_hook_cache_write() {',
    '  [ -d "${1%/*}" ] || mkdir -m 700 "${1%/*}" 2>/dev/null || return 0',
    '  umask 077',
    // Rename so a concurrent event never reads half a line; a failed write must not leave the old lines.
    // `true`, not `:`: a failed redirect on a special builtin exits a POSIX shell.
    `  printf '%s\\n' "$2" \${3:+"$3"} 2>/dev/null > "$1.$$" && mv -f "$1.$$" "$1" 2>/dev/null || { true 2>/dev/null > "$1"; [ ! -e "$1.$$" ] || rm -f "$1.$$" 2>/dev/null; }`,
    '}',
    'lany_hook_meta_curl_write() {',
    '  [ -d "${1%/*}" ] || mkdir -m 700 "${1%/*}" 2>/dev/null || return 1',
    '  umask 077',
    // Keep packed metadata (which embeds launchToken) in an owner-only curl config off argv.
    `  printf 'header = "X-Lany-Agent-Hook-Meta: %s"\\n' "$2" 2>/dev/null > "$1.curl.$$" && mv -f "$1.curl.$$" "$1.curl" 2>/dev/null || { rm -f "$1.curl" "$1.curl.$$" 2>/dev/null; return 1; }`,
    '}',
    'lany_hook_pack_metadata() {',
    // Length prefixes keep different inputs from forming the same key.
    '  lany_hook_meta_key="${#LANY_PANE_KEY}:$LANY_PANE_KEY ${#LANY_TAB_ID}:$LANY_TAB_ID ${#LANY_AGENT_LAUNCH_TOKEN}:$LANY_AGENT_LAUNCH_TOKEN ${#LANY_WORKTREE_ID}:$LANY_WORKTREE_ID ${#LANY_AGENT_HOOK_ENV}:$LANY_AGENT_HOOK_ENV ${#LANY_AGENT_HOOK_VERSION}:$LANY_AGENT_HOOK_VERSION"',
    '  lany_hook_meta_file= lany_hook_meta_curl= lany_hook_cache_agent=',
    '  if lany_hook_cache_file; then',
    '    lany_hook_meta_file=$lany_hook_cache_path',
    '    lany_hook_cache_read',
    '    lany_hook_metadata=${lany_hook_cache_line%% *}',
    '    if [ -n "$lany_hook_metadata" ] && [ "${lany_hook_cache_line#* }" = "$lany_hook_meta_key" ]; then',
    '      lany_hook_meta_curl_line=',
    '      [ ! -r "$lany_hook_meta_file.curl" ] || { IFS= read -r lany_hook_meta_curl_line; } 2>/dev/null < "$lany_hook_meta_file.curl"',
    '      if [ "$lany_hook_meta_curl_line" = "header = \\"X-Lany-Agent-Hook-Meta: $lany_hook_metadata\\"" ] || lany_hook_meta_curl_write "$lany_hook_meta_file" "$lany_hook_metadata"; then',
    '        lany_hook_meta_curl="$lany_hook_meta_file.curl"',
    '      fi',
    '      return 0',
    '    fi',
    '  fi',
    `  lany_hook_metadata=$(${PACK_HOOK_METADATA}) && [ -n "$lany_hook_metadata" ] || return 1`,
    '  if [ -n "$lany_hook_meta_file" ]; then',
    // Write .curl before the cache key so a concurrent hit on the new key never observes an older .curl.
    '    if lany_hook_meta_curl_write "$lany_hook_meta_file" "$lany_hook_metadata"; then',
    '      lany_hook_meta_curl="$lany_hook_meta_file.curl"',
    '    fi',
    '    lany_hook_cache_write "$lany_hook_meta_file" "$lany_hook_metadata $lany_hook_meta_key" "$lany_hook_cache_agent"',
    '  fi',
    '  return 0',
    '}'
  ]
}

type PosixAgentHookPostOptions = {
  curlCommand?: string
  indent?: string
  decisionHeaderVar?: string
  /** Take the header from `buildPosixHookMetadataCacheLines` instead of packing it every event. */
  cachedMetadata?: boolean
  /** Convert -K config paths via wslpath when curlCommand may resolve to Windows curl.exe under WSL. */
  windowsCurlFallback?: boolean
}

export function buildPosixAgentHookPostCommand(
  source: AgentHookSource,
  options: PosixAgentHookPostOptions = {}
): string[] {
  const rawCurlCommand = options.curlCommand ?? 'curl'
  const curlCommand = posixCurlCommand(rawCurlCommand)
  const indent = options.indent ?? '  '
  // Only Claude's and Codex's scripts capture this; the host checks the attachment before trusting it.
  const tmux = source === 'claude' || source === 'codex'
  // Names the decision format the script prints; absent, Lany Agent never waits on plugins.
  const decisionLine = options.decisionHeaderVar
    ? `-H "X-Lany-Hook-Decision: \${${options.decisionHeaderVar}:-}" \\`
    : null
  const url = `"http://127.0.0.1:\${LANY_AGENT_HOOK_PORT}/hook/${source}"`
  const packMetadata = options.cachedMetadata
    ? ['  lany_hook_pack_metadata && {']
    : [`  lany_hook_metadata=$(${PACK_HOOK_METADATA}) &&`, '  [ -n "$lany_hook_metadata" ] && {']

  const rawJsonInvoke = (
    cfgFlags: readonly string[],
    lineIndent: string,
    prefix = '',
    suffix = ''
  ): string[] => [
    `${lineIndent}${prefix}printf '%s' "$payload" | ${curlCommand} -sS -X POST ${url} \\`,
    `${lineIndent}${indent}--connect-timeout "\${connect_timeout:-0.5}" --max-time "\${max_time:-1.5}" \\`,
    `${lineIndent}${indent}--noproxy "127.0.0.1" \\`,
    ...cfgFlags.map((flag) => `${lineIndent}${indent}${flag} \\`),
    `${lineIndent}${indent}-H "Content-Type: application/json" \\`,
    `${lineIndent}${indent}-H "X-Lany-Agent-Hook-Meta-Encoding: base64" \\`,
    `${lineIndent}${indent}-H "X-Lany-Agent-Process: \${lany_agent_process:-}" \\`,
    ...(tmux ? [`${lineIndent}${indent}-H "X-Lany-Tmux-Pane: \${lany_tmux_pane:-}" \\`] : []),
    ...(decisionLine ? [`${lineIndent}${indent}${decisionLine}`] : []),
    `${lineIndent}${indent}--data-binary @-${suffix}`
  ]

  const formInvoke = (
    cfgFlags: readonly string[],
    lineIndent: string,
    prefix = '',
    suffix = ''
  ): string[] => [
    `${lineIndent}${prefix}printf '%s' "$payload" | ${curlCommand} -sS -X POST ${url} \\`,
    `${lineIndent}${indent}--connect-timeout "\${connect_timeout:-0.5}" --max-time "\${max_time:-1.5}" \\`,
    `${lineIndent}${indent}--noproxy "127.0.0.1" \\`,
    ...cfgFlags.map((flag) => `${lineIndent}${indent}${flag} \\`),
    `${lineIndent}${indent}-H "Content-Type: application/x-www-form-urlencoded" \\`,
    ...(decisionLine ? [`${lineIndent}${indent}${decisionLine}`] : []),
    `${lineIndent}${indent}--data-urlencode "paneKey=\${LANY_PANE_KEY}" \\`,
    `${lineIndent}${indent}--data-urlencode "tabId=\${LANY_TAB_ID}" \\`,
    `${lineIndent}${indent}--data-urlencode "worktreeId=\${LANY_WORKTREE_ID}" \\`,
    `${lineIndent}${indent}--data-urlencode "env=\${LANY_AGENT_HOOK_ENV}" \\`,
    `${lineIndent}${indent}--data-urlencode "version=\${LANY_AGENT_HOOK_VERSION}" \\`,
    `${lineIndent}${indent}--data-urlencode "agentProcess=\${lany_agent_process:-}" \\`,
    ...(tmux ? [`${lineIndent}${indent}--data-urlencode "tmuxPane=\${lany_tmux_pane:-}" \\`] : []),
    `${lineIndent}${indent}--data-urlencode "payload@-"${suffix}`
  ]

  const rawJsonWindowsBranch = options.windowsCurlFallback
    ? [
        `    case ${rawCurlCommand} in`,
        '      (*.exe)',
        '        lany_win_tok_cfg= lany_win_meta_cfg= lany_win_tmp_cfg=',
        '        [ -z "$lany_hook_token_cfg" ] || lany_win_tok_cfg=$(wslpath -w "$lany_hook_token_cfg" 2>/dev/null || true)',
        '        [ -z "${lany_hook_meta_curl:-}" ] || [ ! -r "$lany_hook_meta_curl" ] || lany_win_meta_cfg=$(wslpath -w "$lany_hook_meta_curl" 2>/dev/null || true)',
        '        if [ -n "$lany_win_tok_cfg" ] && [ -n "$lany_win_meta_cfg" ]; then',
        ...rawJsonInvoke(['-K "$lany_win_tok_cfg"', '-K "$lany_win_meta_cfg"'], '          '),
        '        else',
        ...escapeCurlConfigValueLines('lany_curl_tok', '"$LANY_AGENT_HOOK_TOKEN"', '          '),
        '          umask 077',
        '          lany_win_tmp_cfg=$(mktemp "${TMPDIR:-/tmp}/.lany-hook-curl.XXXXXX" 2>/dev/null) &&',
        `          printf 'header = "X-Lany-Agent-Hook-Token: %s"\\nheader = "X-Lany-Agent-Hook-Meta: %s"\\n' "$lany_curl_tok" "$lany_hook_metadata" > "$lany_win_tmp_cfg" 2>/dev/null &&`,
        '          lany_win_tmp_path=$(wslpath -w "$lany_win_tmp_cfg" 2>/dev/null) &&',
        ...rawJsonInvoke(['-K "$lany_win_tmp_path"'], '          '),
        '          lany_win_rc=$?',
        '          [ -z "$lany_win_tmp_cfg" ] || rm -f "$lany_win_tmp_cfg" 2>/dev/null || :',
        '          (exit "$lany_win_rc")',
        '        fi',
        '        ;;',
        '      (*)'
      ]
    : []

  const rawJsonPosixIndent = options.windowsCurlFallback ? '        ' : '    '
  const rawJsonPosixBody = options.cachedMetadata
    ? [
        `${rawJsonPosixIndent}if [ -n "$lany_hook_token_cfg" ] && [ -n "\${lany_hook_meta_curl:-}" ] && [ -r "$lany_hook_meta_curl" ]; then`,
        ...rawJsonInvoke(
          ['-K "$lany_hook_token_cfg"', '-K "$lany_hook_meta_curl"'],
          `${rawJsonPosixIndent}  `
        ),
        `${rawJsonPosixIndent}else`,
        resolveCurlFdLine(`${rawJsonPosixIndent}  `),
        ...escapeCurlConfigValueLines(
          'lany_curl_tok',
          '"$LANY_AGENT_HOOK_TOKEN"',
          `${rawJsonPosixIndent}  `
        ),
        ...rawJsonInvoke(
          ['-K "$lany_curl_fd"'],
          `${rawJsonPosixIndent}  `,
          `printf 'header = "X-Lany-Agent-Hook-Token: %s"\\nheader = "X-Lany-Agent-Hook-Meta: %s"\\n' "$lany_curl_tok" "$lany_hook_metadata" | { `,
          '; } 3<&0'
        ),
        `${rawJsonPosixIndent}fi`
      ]
    : [
        resolveCurlFdLine(rawJsonPosixIndent),
        ...escapeCurlConfigValueLines(
          'lany_curl_tok',
          '"$LANY_AGENT_HOOK_TOKEN"',
          rawJsonPosixIndent
        ),
        ...rawJsonInvoke(
          ['-K "$lany_curl_fd"'],
          rawJsonPosixIndent,
          `printf 'header = "X-Lany-Agent-Hook-Token: %s"\\nheader = "X-Lany-Agent-Hook-Meta: %s"\\n' "$lany_curl_tok" "$lany_hook_metadata" | { `,
          '; } 3<&0'
        )
      ]

  const formWindowsBranch = options.windowsCurlFallback
    ? [
        `  case ${rawCurlCommand} in`,
        '    (*.exe)',
        ...escapeCurlConfigValueLines('lany_curl_tok', '"$LANY_AGENT_HOOK_TOKEN"', '      '),
        ...escapeCurlConfigValueLines(
          'lany_curl_launch',
          '"${LANY_AGENT_LAUNCH_TOKEN:-}"',
          '      '
        ),
        '      umask 077',
        '      lany_win_tmp_cfg=$(mktemp "${TMPDIR:-/tmp}/.lany-hook-curl.XXXXXX" 2>/dev/null) &&',
        `      printf 'header = "X-Lany-Agent-Hook-Token: %s"\\ndata-urlencode = "launchToken=%s"\\n' "$lany_curl_tok" "$lany_curl_launch" > "$lany_win_tmp_cfg" 2>/dev/null &&`,
        '      lany_win_tmp_path=$(wslpath -w "$lany_win_tmp_cfg" 2>/dev/null) &&',
        ...formInvoke(['-K "$lany_win_tmp_path"'], '      '),
        '      lany_win_rc=$?',
        '      [ -z "$lany_win_tmp_cfg" ] || rm -f "$lany_win_tmp_cfg" 2>/dev/null || :',
        '      (exit "$lany_win_rc")',
        '      ;;',
        '    (*)'
      ]
    : []

  const formPosixIndent = options.windowsCurlFallback ? '      ' : '  '
  const formPosixBody = [
    resolveCurlFdLine(formPosixIndent),
    ...escapeCurlConfigValueLines('lany_curl_tok', '"$LANY_AGENT_HOOK_TOKEN"', formPosixIndent),
    ...escapeCurlConfigValueLines(
      'lany_curl_launch',
      '"${LANY_AGENT_LAUNCH_TOKEN:-}"',
      formPosixIndent
    ),
    ...formInvoke(
      ['-K "$lany_curl_fd"'],
      formPosixIndent,
      `printf 'header = "X-Lany-Agent-Hook-Token: %s"\\ndata-urlencode = "launchToken=%s"\\n' "$lany_curl_tok" "$lany_curl_launch" | { `,
      '; } 3<&0'
    )
  ]

  return [
    `if [ "\${LANY_AGENT_HOOK_TRANSPORT:-}" = "${LANY_HOOK_RAW_JSON_TRANSPORT}" ] && command -v base64 >/dev/null 2>&1 && command -v tr >/dev/null 2>&1; then`,
    ...packMetadata,
    ...(options.cachedMetadata || options.windowsCurlFallback
      ? resolveEndpointCurlConfigLines('    ')
      : []),
    ...rawJsonWindowsBranch,
    ...rawJsonPosixBody,
    ...(options.windowsCurlFallback ? ['        ;;', '    esac'] : []),
    '  }',
    'else',
    ...formWindowsBranch,
    ...formPosixBody,
    ...(options.windowsCurlFallback ? ['      ;;', '  esac'] : []),
    'fi'
  ]
}
