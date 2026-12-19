/** Whether the execution host is running or has queued a Lany Agent Git command that can change this worktree. */
export type GitMutationInFlight = {
  inFlight: boolean
}
