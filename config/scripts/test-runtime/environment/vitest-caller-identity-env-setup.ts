// Clear the launching terminal’s inherited Lany Agent identity so test branches depend on fixture env, not which agent launched runner.
// Clear the launching terminal's identity too: macOS /etc/zshrc and /etc/bashrc source /etc/{zsh,bash}rc_$TERM_PROGRAM.
for (const name of [
  'LANY_AGENT_SESSION_ID',
  'LANY_STRUCTURED_SESSION',
  'LANY_WORKTREE_ID',
  'LANY_WORKSPACE_ID',
  'LANY_RUNTIME_SOURCE_ID',
  'LANY_RUNTIME_SOURCE_INCARNATION',
  'LANY_RUNTIME_SOURCE_PROFILE_PATH',
  'TERM_PROGRAM',
  'TERM_PROGRAM_VERSION',
  'TERM_SESSION_ID'
]) {
  delete process.env[name]
}
