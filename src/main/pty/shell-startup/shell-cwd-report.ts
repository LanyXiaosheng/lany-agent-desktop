// Encode only on folder changes; re-send each prompt so a child shell's report cannot stick.
export const BASH_CWD_REPORT_BLOCK = `__lany_osc133_cwd_report() {
  if [[ -n "\${MSYSTEM:-}" && -z "\${WSL_DISTRO_NAME:-}" ]]; then
    # Virtual MSYS mounts need a native path probe; never publish them as Windows root folders.
    case "$PWD" in /[A-Za-z]|/[A-Za-z]/*|//*) ;; *) return 0 ;; esac
  fi
  if [[ "$PWD" != "\${__lany_cwd_reported-}" ]]; then
    __lany_cwd_reported=$PWD
    local LC_ALL=C __lany_e= __lany_c __lany_i
    for (( __lany_i = 0; __lany_i < \${#PWD}; __lany_i++ )); do
      __lany_c=\${PWD:__lany_i:1}
      case $__lany_c in
        [A-Za-z0-9/._~-]) __lany_e+=$__lany_c ;;
        *) builtin printf -v __lany_c '%d' "'$__lany_c"; builtin printf -v __lany_c '%%%02X' $(( __lany_c & 255 )); __lany_e+=$__lany_c ;;
      esac
    done
    if [[ -n "\${MSYSTEM:-}" && -z "\${WSL_DISTRO_NAME:-}" && "$__lany_e" != //* ]]; then
      __lany_e="/\${__lany_e:1:1}:/\${__lany_e:3}"
    fi
    __lany_cwd_encoded=$__lany_e
  fi
  builtin printf '\\033]7;file://localhost%s\\007' "\${__lany_cwd_encoded-}"
}`

export const ZSH_CWD_REPORT_BLOCK = `__lany_cwd_report() {
  builtin emulate -L zsh
  builtin setopt no_multibyte
  if [[ $PWD != \${__lany_cwd_reported-} ]]; then
    builtin typeset -g __lany_cwd_reported=$PWD
    local __lany_e= __lany_c __lany_i
    for (( __lany_i = 1; __lany_i <= $#PWD; __lany_i++ )); do
      __lany_c=$PWD[__lany_i]
      case $__lany_c in
        ([A-Za-z0-9/._~-]) __lany_e+=$__lany_c ;;
        (*) builtin printf -v __lany_c '%d' "'$__lany_c"; builtin printf -v __lany_c '%%%02X' $(( __lany_c & 255 )); __lany_e+=$__lany_c ;;
      esac
    done
    builtin typeset -g __lany_cwd_encoded=$__lany_e
  fi
  builtin printf '\\033]7;file://localhost%s\\007' "\${__lany_cwd_encoded-}"
}`
