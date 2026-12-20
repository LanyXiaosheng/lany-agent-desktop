import { basename, win32 as pathWin32 } from 'node:path'

export const POSIX_SHELL_STARTUP_COMMAND_ENV = 'LANY_POSIX_SHELL_STARTUP_COMMAND'

export function supportsPosixShellStartupCommand(shellPath: string): boolean {
  const shellName = pathWin32.basename(basename(shellPath)).toLowerCase()
  return shellName === 'bash' || shellName === 'zsh' || shellName === 'fish'
}

export function getBashStartupCommandPromptBlock(): string {
  return `if [[ \${${POSIX_SHELL_STARTUP_COMMAND_ENV}+present} == present ]]; then
  __lany_remove_startup_command_prompt_hook() {
    local __lany_item
    local -a __lany_remaining=()
    if (( BASH_VERSINFO[0] > 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] >= 1) )); then
      for __lany_item in "\${PROMPT_COMMAND[@]+"\${PROMPT_COMMAND[@]}"}"; do
        [[ "$__lany_item" == "__lany_run_startup_command" ]] || __lany_remaining+=("$__lany_item")
      done
      PROMPT_COMMAND=("\${__lany_remaining[@]+"\${__lany_remaining[@]}"}")
    else
      for __lany_item in "\${__lany_prompt_command_suffix[@]+"\${__lany_prompt_command_suffix[@]}"}"; do
        [[ "$__lany_item" == "__lany_run_startup_command" ]] || __lany_remaining+=("$__lany_item")
      done
      __lany_prompt_command_suffix=("\${__lany_remaining[@]+"\${__lany_remaining[@]}"}")
    fi
  }
  __lany_run_startup_command() {
    __lany_in_startup_command=1
    local __lany_command="$${POSIX_SHELL_STARTUP_COMMAND_ENV}" __lany_status
    unset ${POSIX_SHELL_STARTUP_COMMAND_ENV}
    __lany_remove_startup_command_prompt_hook
    unset -f __lany_remove_startup_command_prompt_hook
    builtin history -s "$__lany_command" 2>/dev/null || true
    builtin printf '%s\n' "$__lany_command"
    __lany_in_command=1
    builtin printf "\\033]133;C\\007"
    eval "$__lany_command"
    __lany_status=$?
    builtin printf "\\033]133;D;%s\\007" "$__lany_status"
    unset -f __lany_run_startup_command
    # Why last: functrace runs DEBUG before every statement here, and only the flag keeps it from emitting C.
    unset __lany_in_command __lany_in_startup_command
  }
  __lany_append_prompt_command "__lany_run_startup_command"
fi`
}
