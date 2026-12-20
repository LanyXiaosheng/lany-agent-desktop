/** The host's own Lany Agent account sign-in, which a phone runs on the host it names; spread into the
 *  execution-host routes. Signing in/out needs the same power as running commands on the host. */
export const MOBILE_LANY_ACCOUNT_RPC_METHODS = [
  'lanyAccount.selectOrg',
  'lanyAccount.signIn.cancel',
  'lanyAccount.signIn.complete',
  'lanyAccount.signIn.start',
  'lanyAccount.signIn.wait',
  'lanyAccount.signOut',
  'lanyAccount.status',
  'lanyAccount.subscribe',
  'lanyAccount.unsubscribe'
] as const
