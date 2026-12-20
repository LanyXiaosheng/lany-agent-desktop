/** Capture before Lany Agent inserts its managed-script shell. */
export const HOOK_PARENT_CAPTURE = 'LANY_HOOK_AGENT_PID="${PPID:-}"; export LANY_HOOK_AGENT_PID; '

const DARWIN_PS_CAPTURE = [
  '    lany_agent_cmdline=$(exec /bin/ps -p "$lany_agent_pid" -o ppid=,args= 2>/dev/null)',
  '    lany_agent_cmdline=${lany_agent_cmdline#"${lany_agent_cmdline%%[! ]*}"}',
  '    lany_agent_ppid=${lany_agent_cmdline%% *}',
  '    lany_agent_cmdline=${lany_agent_cmdline#* }',
  '    lany_agent_cmdline=${lany_agent_cmdline#"${lany_agent_cmdline%%[! ]*}"}',
  // Match the shell on argv[0] only: an agent's prompt in its args can quote this wrapper.
  '    case "${lany_agent_cmdline%% *}" in sh|*/sh|dash|*/dash|bash|*/bash|zsh|*/zsh)',
  '      case "$lany_agent_cmdline" in *LANY_HOOK_AGENT_PID=*)',
  '        case "$lany_agent_ppid" in ""|0|1|*[!0-9]*) ;; *) lany_agent_pid=$lany_agent_ppid ;; esac ;; esac ;; esac',
  // Match the host probe's timezone when comparing local-time lstart strings.
  '    lany_agent_start=$(TZ=UTC0 LC_ALL=C exec /bin/ps -p "$lany_agent_pid" -o lstart= 2>/dev/null)',
  '    lany_agent_start=${lany_agent_start#"${lany_agent_start%%[! ]*}"}',
  '    lany_agent_start=${lany_agent_start%"${lany_agent_start##*[! ]}"}',
  '    [ -z "$lany_agent_start" ] || lany_agent_process="{\\"pid\\":$lany_agent_pid,\\"platform\\":\\"darwin\\",\\"startTime\\":\\"$lany_agent_start\\"}"'
]

/** Linux reads /proc; macOS needs ps. With `reuseOnToolEvents`, a tool event (`lany_hook_tool_event`, set by
 *  the hook script) takes the pane's last ps answer for the same PID and launch; every other event asks ps
 *  again (Claude sends SessionStart first and Antigravity sends PreInvocation first), so a reused PID never
 *  inherits an old answer. Needs `buildPosixHookMetadataCacheLines` first. */
export function buildHookProcessCapture(
  options: { reuseOnToolEvents?: boolean; createCacheFile?: boolean } = {}
): string[] {
  const writeGuard = options.createCacheFile
    ? '[ -z "$lany_agent_cache" ] || { [ ! -f "$lany_agent_cache" ] && [ -z "$lany_agent_record" ]; }'
    : '[ ! -f "$lany_agent_cache" ]'
  const darwin = options.reuseOnToolEvents
    ? [
        '    lany_agent_cache= lany_agent_cached= lany_agent_header= lany_agent_key="$lany_agent_pid ${#LANY_AGENT_LAUNCH_TOKEN}:${LANY_AGENT_LAUNCH_TOKEN:-}"',
        // The pane's header cache file holds the record as its second line.
        '    if lany_hook_cache_file; then',
        '      lany_agent_cache=$lany_hook_cache_path',
        '      lany_hook_cache_read',
        '      lany_agent_header=$lany_hook_cache_line lany_agent_cached=$lany_hook_cache_agent',
        '    fi',
        `    case "\${lany_hook_tool_event:-}:$lany_agent_cached" in "1:$lany_agent_key {\\"pid\\":$lany_agent_pid,\\"platform\\":\\"darwin\\",\\"startTime\\":\\""?*'"}') lany_agent_process=\${lany_agent_cached#"$lany_agent_key "} ;; esac`,
        '    if [ -z "$lany_agent_process" ]; then',
        ...DARWIN_PS_CAPTURE.map((line) => `  ${line}`),
        // Only the hook's own caller (an unwrapped shell's PID is new on every run), and never over another
        // live agent sharing the pane, which would evict it on every switch.
        '      lany_agent_owner=${lany_agent_cached%% *}',
        '      case "$lany_agent_owner" in ""|*[!0-9]*|"$lany_agent_pid") ;; *) ! kill -0 "$lany_agent_owner" 2>/dev/null || lany_agent_cache= ;; esac',
        // A failed ps empties the record, so a later tool event can't reuse another process's answer.
        '      lany_agent_record=${lany_agent_process:+"$lany_agent_key $lany_agent_process"}',
        `      ${writeGuard} || [ "$lany_agent_pid" != "\${LANY_HOOK_AGENT_PID:-}" ] || [ "$lany_agent_cached" = "$lany_agent_record" ] || lany_hook_cache_write "$lany_agent_cache" "$lany_agent_header" "$lany_agent_record"`,
        '    fi'
      ]
    : DARWIN_PS_CAPTURE
  return [
    'lany_agent_process= lany_agent_pid="${LANY_HOOK_AGENT_PID:-}"',
    // Field 2 after the command name is ppid; field 20 is the start time in clock ticks since boot.
    'lany_agent_stat_fields() { lany_agent_ppid=${2-}; lany_agent_start=${20-}; }',
    '[ -z "${LANY_PANE_KEY:-}" ] || case "$lany_agent_pid" in ""|*[!0-9]*) ;; *)',
    '  if [ -r "/proc/$lany_agent_pid/stat" ]; then',
    '    lany_agent_stat= lany_agent_line= lany_agent_boot= lany_agent_start= lany_agent_ppid= lany_agent_cmdline=',
    // Read to EOF: a command name may contain a newline, and the strip below takes the last ") ".
    '    while IFS= read -r lany_agent_line || [ -n "$lany_agent_line" ]; do lany_agent_stat="$lany_agent_stat$lany_agent_line "; lany_agent_line=; done 2>/dev/null < "/proc/$lany_agent_pid/stat"',
    '    lany_agent_stat_fields ${lany_agent_stat##*) }',
    // agy runs hooks via `sh -c`; a shell that forks for it leaves $PPID on that short-lived wrapper.
    '    case "${lany_agent_stat%%) *}" in *" (sh"|*" (dash"|*" (bash"|*" (zsh")',
    '      while IFS= read -r lany_agent_line || [ -n "$lany_agent_line" ]; do lany_agent_cmdline="$lany_agent_cmdline$lany_agent_line "; lany_agent_line=; done 2>/dev/null < "/proc/$lany_agent_pid/cmdline"',
    '      case "$lany_agent_cmdline" in *LANY_HOOK_AGENT_PID=*)',
    '        case "$lany_agent_ppid" in ""|0|1|*[!0-9]*) ;; *)',
    '          if [ -r "/proc/$lany_agent_ppid/stat" ]; then',
    '            lany_agent_pid=$lany_agent_ppid lany_agent_stat= lany_agent_line= lany_agent_start=',
    '            while IFS= read -r lany_agent_line || [ -n "$lany_agent_line" ]; do lany_agent_stat="$lany_agent_stat$lany_agent_line "; lany_agent_line=; done 2>/dev/null < "/proc/$lany_agent_pid/stat"',
    '            lany_agent_stat_fields ${lany_agent_stat##*) }',
    '          fi ;; esac ;; esac ;; esac',
    '    IFS= read -r lany_agent_boot 2>/dev/null < /proc/sys/kernel/random/boot_id',
    '    case "$lany_agent_start" in ""|*[!0-9]*) ;; *)',
    '      [ -z "$lany_agent_boot" ] || lany_agent_process="{\\"pid\\":$lany_agent_pid,\\"platform\\":\\"linux\\",\\"startTime\\":\\"$lany_agent_boot:$lany_agent_start\\"}" ;; esac',
    // Bash sets OSTYPE on macOS; other shells still ask uname.
    '  elif case "${OSTYPE-}" in darwin*) ;; *) [ "$(uname -s 2>/dev/null)" = Darwin ] ;; esac; then',
    ...darwin,
    '  fi ;;',
    'esac',
    ...buildHookTmuxPaneCapture()
  ]
}

/** A tmux pane's own server, socket and pane id: a hook from inside tmux names a conversation its
 *  server, not the Lany Agent pane, keeps alive; also a lookup hint for the host's attachment check. */
export function buildHookTmuxPaneCapture(): string[] {
  return [
    'lany_tmux_pane=',
    'case "${TMUX_PANE:-}" in %[0-9]*) [ -z "${TMUX:-}" ] || lany_tmux_pane="$TMUX_PANE ${TMUX%,*,*}" ;; esac',
    '[ "$lany_tmux_pane" != "${LANY_INHERITED_TMUX:-}" ] || lany_tmux_pane='
  ]
}
