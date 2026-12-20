/** Leads PATH with the managed WSL CLI after startup files ran; an unusable CLI only warns. */
export const WSL_MANAGED_CLI_PATH_RESTORE = `if [ -n "\${LANY_WSL_CLI_DIR:-}" ]; then
  if [ -x "$LANY_WSL_CLI_DIR/\${LANY_CLI_COMMAND:-}" ]; then
    export PATH="$LANY_WSL_CLI_DIR\${PATH:+:$PATH}"
  else
    printf 'Lany Agent CLI unavailable: cannot run %s. Check WSL Windows-drive mount options.\\n' "$LANY_WSL_CLI_DIR/\${LANY_CLI_COMMAND:-}" >&2
  fi
fi`
