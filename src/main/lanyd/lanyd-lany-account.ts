import { getAppEnvironment } from '../../shared/app-lifecycle/app-environment'
import { botAccountSwitchBlocker } from '../bots/bot-account-switch-blocker'
import { LanyAccountService } from '../lany-profiles/lany-account-service'
import { flushUnsavedCloudSessions } from '../lany-profiles/cloud-session/profile-cloud-session-owner'
import { installLanyServerSignIn, LanyServerSignIn } from '../lany-profiles/lany-server-sign-in'
import { GoogleConnect, installGoogleConnect } from '../google/google-connect'
import type { BotController } from '../bots/bot-controller'
import type { ConnectorCloud } from '../connector-cloud/connector-cloud'
import type { LanydRelay } from './lanyd-relay'
import type { BackendServiceCleanup } from '../backend/service-composition'
import { lanydServedProfileId } from './lanyd-served-profile'
import type * as LanydConnector from './lanyd-connector'
import { scheduleTeamPolicyRefresh } from '../lany-profiles/cloud-auth/team-policy-refresh'

/** The daemon's relay host and its Lany Agent account, which signs the relay in and out. */
export async function installLanydRelayAndAccount(
  runtime: Parameters<typeof installLanydLanyAccount>[0],
  registerCleanup: (cleanup: BackendServiceCleanup) => void
): Promise<LanydRelay> {
  const { createLanydRelay } = await import('./lanyd-relay')
  const relay = createLanydRelay(registerCleanup)
  installLanydLanyAccount(runtime, relay, registerCleanup)
  return relay
}

/** The daemon's connector host, loaded on first use like its relay. */
export async function installLanydConnectorHost(
  ...args: Parameters<typeof LanydConnector.installLanydConnector>
): Promise<ReturnType<typeof LanydConnector.installLanydConnector>> {
  const { installLanydConnector } = await import('./lanyd-connector')
  return installLanydConnector(...args)
}

/** lanyd's Lany Agent account: signed in only through a client that relays the code, never a browser here. */
export function installLanydLanyAccount(
  runtime: {
    bots: Pick<BotController, 'list'>
    serveLanyProfile: (profileId: string) => void
    getConnectorCloud: () => Pick<
      ConnectorCloud,
      'accountChanged' | 'signOutStarted' | 'signOutFinished' | 'signedIn'
    > | null
  },
  relay: Pick<LanydRelay, 'accountChanged' | 'signOutStarted'>,
  registerCleanup: (cleanup: BackendServiceCleanup) => void,
  /** The profile lanyd serves, chosen at startup. */
  profileId = lanydServedProfileId()
): void {
  if (profileId) {
    runtime.serveLanyProfile(profileId)
  }
  const account = new LanyAccountService({
    openBrowser: async () => {
      throw new Error(
        'This server has no browser. Sign it in from a paired client or `lany auth login`.'
      )
    },
    accountBoundLinks: botAccountSwitchBlocker({
      bots: () => runtime.bots,
      profileId: () => profileId
    }),
    // A sign-out or switch on this server stops its relay and connector at once, as on the desktop.
    hooks: {
      onAuthMutation: () => {
        relay.accountChanged()
        runtime.getConnectorCloud()?.accountChanged()
      },
      onSignedIn: () => runtime.getConnectorCloud()?.signedIn(),
      onBeforeSignOut: () => {
        relay.signOutStarted()
        runtime.getConnectorCloud()?.signOutStarted()
      },
      onAfterSignOut: () => runtime.getConnectorCloud()?.signOutFinished()
    }
  })
  const server = new LanyServerSignIn({ account })
  installLanyServerSignIn(server)
  server.startDailyRefresh()
  registerCleanup(scheduleTeamPolicyRefresh(account))
  // A rotation saved only in memory would be replayed after restart and end the session family.
  getAppEnvironment().onWillQuit(flushUnsavedCloudSessions)
  registerCleanup(() => installLanyServerSignIn(null))
  // No browser here: Google sign-in prints its link and takes the pasted address, or a paired desktop's.
  installGoogleConnect(new GoogleConnect())
  registerCleanup(() => installGoogleConnect(null))
}
