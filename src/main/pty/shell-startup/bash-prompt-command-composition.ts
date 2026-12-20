export const BASH_PROMPT_COMMAND_COMPOSITION_BLOCK = `# Finish bash-preexec's deferred install now; composing PROMPT_COMMAND would strand its install string.
# Not under function tracing: there Lany Agent's chained DEBUG trap fires preexec during prompt hooks, pairing the wrong command.
# Not for a multi-element PROMPT_COMMAND before bash 5.1: the install rewrites only element 0, so preexec reports the later elements.
if [[ -n "\${__bp_install_string:-}" && -z "\${__bp_enable_subshells:-}" && ! -o functrace && "\${PROMPT_COMMAND[*]:-}" == *"$__bp_install_string"* ]] &&
  ! shopt -q extdebug &&
  { [[ "\${!PROMPT_COMMAND[*]}" == 0 ]] || (( BASH_VERSINFO[0] > 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] >= 1) )); }; then
  # Its recursion guards skip the install's precmd run (the first prompt runs it) and keep this rcfile out of preexec.
  __bp_inside_precmd=1 __bp_inside_preexec=1
  eval "$__bp_install_string"
  __bp_preexec_interactive_mode=""
  __bp_inside_precmd=0 __bp_inside_preexec=0
fi
__lany_normalize_prompt_command_part() {
  local __lany_value="$1" __lany_output_name="$2" __lany_character __lany_chunk
  local __lany_value_length=\${#1} __lany_suffix_length=0 __lany_backslash_length=0
  local __lany_output_length __lany_scan_start
  while (( __lany_value_length - __lany_suffix_length >= 1024 )); do
    __lany_scan_start=$(( __lany_value_length - __lany_suffix_length - 1024 ))
    __lany_chunk="\${__lany_value:__lany_scan_start:1024}"
    case "$__lany_chunk" in
      *[!$' \\t\\n;']*) break ;;
      *) __lany_suffix_length=$(( __lany_suffix_length + 1024 )) ;;
    esac
  done
  while (( __lany_suffix_length < __lany_value_length )); do
    __lany_character="\${__lany_value: -__lany_suffix_length - 1:1}"
    case "$__lany_character" in
      ' '|$'\\t'|$'\\n'|';') __lany_suffix_length=$(( __lany_suffix_length + 1 )) ;;
      *) break ;;
    esac
  done
  __lany_output_length=$(( \${#__lany_value} - __lany_suffix_length ))
  while (( __lany_output_length - __lany_backslash_length >= 1024 )); do
    __lany_scan_start=$(( __lany_output_length - __lany_backslash_length - 1024 ))
    __lany_chunk="\${__lany_value:__lany_scan_start:1024}"
    case "$__lany_chunk" in
      *[!\\\\]*) break ;;
      *) __lany_backslash_length=$(( __lany_backslash_length + 1024 )) ;;
    esac
  done
  while (( __lany_backslash_length < __lany_output_length )); do
    __lany_character="\${__lany_value:__lany_output_length - __lany_backslash_length - 1:1}"
    [[ "$__lany_character" == '\\' ]] || break
    __lany_backslash_length=$(( __lany_backslash_length + 1 ))
  done
  # Preserve the first separator when an odd backslash run escapes it.
  if (( __lany_suffix_length > 0 && __lany_backslash_length % 2 == 1 )); then
    __lany_suffix_length=$(( __lany_suffix_length - 1 ))
    __lany_backslash_length=0
  fi
  __lany_output_length=$(( \${#__lany_value} - __lany_suffix_length ))
  __lany_value="\${__lany_value:0:__lany_output_length}"
  # Bash 4.4-5.0 scalar prompt evaluation preserves an odd terminal backslash.
  if (( __lany_suffix_length == 0 && ((BASH_VERSINFO[0] == 4 && BASH_VERSINFO[1] >= 4) || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] == 0)) && __lany_backslash_length % 2 == 1 )); then
    __lany_value="$__lany_value\\\\"
  fi
  printf -v "$__lany_output_name" '%s' "$__lany_value"
}
__lany_restore_prompt_status() {
  return "$1"
}
__lany_update_user_debug_trap() {
  local __lany_debug_trap_spec="$1" __lany_unchanged_debug_trap_spec="$2"
  local __lany_debug_trap_command
  [[ "$__lany_debug_trap_spec" != "$__lany_unchanged_debug_trap_spec" ]] || return 0
  [[ "$__lany_debug_trap_spec" != "trap -- '__lany_osc133_preexec' DEBUG" ]] || return 0
  if [[ -z "$__lany_debug_trap_spec" ]]; then
    __lany_user_debug_trap=""
    unset __lany_chained_debug_trap
    return 0
  fi
  __lany_debug_trap_command="\${__lany_debug_trap_spec#trap -- }"
  __lany_debug_trap_command="\${__lany_debug_trap_command% DEBUG}"
  eval "__lany_user_debug_trap=$__lany_debug_trap_command"
  unset __lany_chained_debug_trap
}
__lany_run_user_debug_trap() {
  if [[ -n "\${__lany_user_debug_trap:-}" ]]; then
    eval "$__lany_user_debug_trap" || true
  fi
}
__lany_adopt_outer_debug_trap() {
  local __lany_debug_trap_spec="\${__lany_outer_debug_trap_spec:-}"
  unset __lany_outer_debug_trap_spec
  __lany_update_user_debug_trap "$__lany_debug_trap_spec" "trap -- '__lany_osc133_preexec' DEBUG"
}
__lany_run_prompt_command_array() {
  local __lany_exit_code="\${__lany_prompt_status:-$?}" __lany_prompt_part __lany_prompt_index __lany_user_count
  local __lany_suffix_part
  local __lany_final_prompt_command
  local __lany_in_prompt_dispatch=1 __lany_dispatching_user_prompt_command=""
  unset __lany_prompt_status
  __lany_adopt_outer_debug_trap
  trap '__lany_osc133_preexec' DEBUG
  for __lany_prompt_part in "\${__lany_prompt_command_prefix[@]+"\${__lany_prompt_command_prefix[@]}"}"; do
    if (( __lany_exit_code == 0 )); then
      eval "$__lany_prompt_part"
    else
      __lany_restore_prompt_status "$__lany_exit_code" || eval "$__lany_prompt_part"
    fi
  done
  __lany_user_count=0
  for __lany_prompt_part in "\${__lany_prompt_command_array[@]+"\${__lany_prompt_command_array[@]}"}"; do
    __lany_user_count=$(( __lany_user_count + 1 ))
  done
  for (( __lany_prompt_index = 0; __lany_prompt_index + 1 < __lany_user_count; __lany_prompt_index++ )); do
    __lany_prompt_part="\${__lany_prompt_command_array[__lany_prompt_index]}"
    __lany_dispatching_user_prompt_command=1
    if (( __lany_exit_code == 0 )); then
      eval "$__lany_prompt_part"
    else
      __lany_restore_prompt_status "$__lany_exit_code" || eval "$__lany_prompt_part"
    fi
    __lany_dispatching_user_prompt_command=""
  done
  if (( __lany_user_count > 0 )); then
    __lany_prompt_part="\${__lany_prompt_command_array[__lany_user_count - 1]}"
    # Why: keep the final user hook and Lany Agent suffixes in one status-preserving eval.
    __lany_final_prompt_command='eval "$__lany_prompt_part"'
    for __lany_suffix_part in "\${__lany_prompt_command_suffix[@]+"\${__lany_prompt_command_suffix[@]}"}"; do
      __lany_final_prompt_command+=$'\\n'"$__lany_suffix_part"
    done
    __lany_dispatching_user_prompt_command=1
    if (( __lany_exit_code == 0 )); then
      eval "$__lany_final_prompt_command"
    else
      __lany_restore_prompt_status "$__lany_exit_code" || eval "$__lany_final_prompt_command"
    fi
    __lany_dispatching_user_prompt_command=""
  else
    for __lany_prompt_part in "\${__lany_prompt_command_suffix[@]+"\${__lany_prompt_command_suffix[@]}"}"; do
      if (( __lany_exit_code == 0 )); then
        eval "$__lany_prompt_part"
      else
        __lany_restore_prompt_status "$__lany_exit_code" || eval "$__lany_prompt_part"
      fi
    done
  fi
  return "$__lany_exit_code"
}
__lany_finish_legacy_prompt_dispatch() {
  local __lany_suffix_part
  if [[ -n "\${__lany_in_prompt_command:-}" ]]; then
    for __lany_suffix_part in "\${__lany_prompt_command_suffix[@]+"\${__lany_prompt_command_suffix[@]}"}"; do
      eval "$__lany_suffix_part"
    done
  fi
}
__lany_normalize_prompt_command() {
  [[ -z "\${__lany_prompt_command_normalized:-}" ]] || return 0
  local __lany_prompt_part
  local -a __lany_normalized=()
  for __lany_prompt_part in "\${PROMPT_COMMAND[@]+"\${PROMPT_COMMAND[@]}"}"; do
    __lany_normalize_prompt_command_part "$__lany_prompt_part" __lany_prompt_part
    [[ -n "$__lany_prompt_part" ]] && __lany_normalized+=("$__lany_prompt_part")
  done
  __lany_prompt_command_normalized=1
  if (( BASH_VERSINFO[0] > 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] >= 1) )); then
    PROMPT_COMMAND=("\${__lany_normalized[@]+"\${__lany_normalized[@]}"}")
  else
    __lany_prompt_command_array=("\${__lany_normalized[@]+"\${__lany_normalized[@]}"}")
    __lany_prompt_command_prefix=()
    __lany_prompt_command_suffix=()
    unset PROMPT_COMMAND
    # Why: PID scope distinguishes legacy prompt dispatch from ordinary user command text.
    __lany_prompt_status_variable="__lany_prompt_status_$$"
    __lany_prompt_status_capture_command="$__lany_prompt_status_variable=\\$?"
    __lany_prompt_status_value="\\\${$__lany_prompt_status_variable}"
    # Why: a changed DEBUG trap misses the capture command, and bash <= 4.3 reverts traps set in functions.
    PROMPT_COMMAND="$__lany_prompt_status_capture_command; __lany_in_legacy_prompt_wrapper=1; __lany_prompt_status=$__lany_prompt_status_value"'; __lany_prompt_had_functrace=""; if [[ -o functrace ]]; then __lany_prompt_had_functrace=1; set +T; fi; __lany_outer_debug_trap_spec="$(trap -p DEBUG)"; [[ -z "$__lany_prompt_had_functrace" ]] || set -T; unset __lany_prompt_had_functrace; __lany_run_prompt_command_array; __lany_finish_legacy_prompt_dispatch; trap __lany_osc133_preexec DEBUG; unset __lany_in_legacy_prompt_wrapper'
  fi
}
__lany_prepend_prompt_command() {
  local command="$1"
  __lany_normalize_prompt_command
  if (( BASH_VERSINFO[0] > 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] >= 1) )); then
    PROMPT_COMMAND=("$command" "\${PROMPT_COMMAND[@]+"\${PROMPT_COMMAND[@]}"}")
  else
    __lany_prompt_command_prefix=("$command" "\${__lany_prompt_command_prefix[@]+"\${__lany_prompt_command_prefix[@]}"}")
  fi
}
__lany_append_prompt_command() {
  local command="$1"
  __lany_normalize_prompt_command
  if (( BASH_VERSINFO[0] > 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] >= 1) )); then
    PROMPT_COMMAND+=("$command")
  else
    __lany_prompt_command_suffix+=("$command")
  fi
}`
