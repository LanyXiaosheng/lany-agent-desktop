// Stock zshrc can replace line-init after user config clears the prompt-hook array.
export const ZSH_DEFERRED_LINE_INIT_BLOCK = `__lany_deferred_line_init() {
  builtin emulate -L zsh
  if [[ "\${CONTEXT-}" != start ]]; then
    (( \${+widgets[__lany_saved_line_init]} )) && zle __lany_saved_line_init "$@"
    return 0
  fi
  (( \${+functions[__lany_deferred_init]} )) || return 0
  local __lany_direct_line_init=0
  [[ "\${widgets[zle-line-init]:-}" == user:__lany_deferred_line_init ]] && __lany_direct_line_init=1
  __lany_deferred_init
  if (( __lany_direct_line_init && \${+widgets[zle-line-init]} )); then
    zle zle-line-init "$@"
  elif [[ "\${widgets[zle-line-init]:-}" == user:__lany_prompt_mark ]]; then
    local __lany_prev_line_init_fn=""
    __lany_prompt_mark "$@"
  fi
}
# Run after user prompt hooks without copying their function metadata.
__lany_deferred_sched_init() {
  local __lany_prompt_status=$?
  builtin emulate -L zsh
  (( \${+functions[__lany_deferred_init]} )) && __lany_deferred_init
  builtin unset __lany_deferred_sched_armed
  (( \${+functions[__lany_deferred_sched_init]} )) && builtin unfunction __lany_deferred_sched_init
  return $__lany_prompt_status
}
__lany_arm_deferred_line_init() {
  builtin emulate -L zsh
  if [[ "\${widgets[zle-line-init]:-}" != user:__lany_deferred_line_init ]]; then
    if (( \${+widgets[zle-line-init]} )); then
      zle -A zle-line-init __lany_saved_line_init
    fi
    zle -N zle-line-init __lany_deferred_line_init
  fi
  if (( ! $+__lany_deferred_sched_armed )) && builtin zmodload -F zsh/sched b:sched 2>/dev/null; then
    builtin sched +0 __lany_deferred_sched_init && builtin typeset -g __lany_deferred_sched_armed=1
  fi
}`

// Restore the prior widget before the readiness hook captures it.
export const ZSH_DEFERRED_LINE_INIT_RETIRE_BLOCK = `  if (( \${+widgets[__lany_saved_line_init]} )); then
    if [[ "\${widgets[zle-line-init]:-}" == user:__lany_deferred_line_init ]]; then
      zle -A __lany_saved_line_init zle-line-init
    fi
    zle -D __lany_saved_line_init
  elif [[ "\${widgets[zle-line-init]:-}" == user:__lany_deferred_line_init ]]; then
    zle -D zle-line-init
  fi`

// Why: plugins can copy a call to line-init into their own body; its guard makes it inert after startup.
export const ZSH_DEFERRED_LINE_INIT_CLEANUP_BLOCK = `  if (( ! $+__lany_deferred_sched_armed && \${+functions[__lany_deferred_sched_init]} )); then
    builtin unfunction __lany_deferred_sched_init
  fi`
