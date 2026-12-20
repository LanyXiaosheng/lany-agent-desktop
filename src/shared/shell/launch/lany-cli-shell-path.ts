// Login profiles can rebuild PATH; re-add Lany Agent's CLI first and Lany Agent's own agent copies last.
export const LANY_CLI_POSIX_PATH_RESTORE = `if [ -n "\${LANY_CLI_BIN_DIR:-}" ]; then
  case "\${PATH:-}" in
    "$LANY_CLI_BIN_DIR"|"$LANY_CLI_BIN_DIR":*) ;;
    *) export PATH="$LANY_CLI_BIN_DIR\${PATH:+:$PATH}" ;;
  esac
fi
if [ -n "\${LANY_MANAGED_AGENT_PATH:-}" ]; then
  case ":\${PATH:-}:" in
    *":$LANY_MANAGED_AGENT_PATH:"*) ;;
    *) export PATH="\${PATH:+$PATH:}$LANY_MANAGED_AGENT_PATH" ;;
  esac
fi`

// Fish equivalent of LANY_CLI_POSIX_PATH_RESTORE; never uses bare fish_add_path (which mutates universal $fish_user_paths).
export const LANY_CLI_FISH_PATH_RESTORE = `if set -q LANY_CLI_BIN_DIR; and test -n "$LANY_CLI_BIN_DIR"
  if not set -q PATH[1]; or test "x$PATH[1]" != "x$LANY_CLI_BIN_DIR"
    set -l _lany_path_rest
    for _lany_path_entry in $PATH
      if test "x$_lany_path_entry" != "x$LANY_CLI_BIN_DIR"
        set -a _lany_path_rest "$_lany_path_entry"
      end
    end
    set -gx PATH "$LANY_CLI_BIN_DIR" $_lany_path_rest
  end
end
if set -q LANY_MANAGED_AGENT_PATH
  for _lany_agent_dir in $LANY_MANAGED_AGENT_PATH
    if test -n "$_lany_agent_dir"; and not contains -- "$_lany_agent_dir" $PATH
      set -gx PATH $PATH "$_lany_agent_dir"
    end
  end
end`
