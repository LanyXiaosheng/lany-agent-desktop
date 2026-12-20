import type { OauthLoopbackOutcome } from '../../shared/oauth-loopback-ipc'
import { translateMain } from '../i18n/main-i18n'
import { lanyCallbackOutcome } from '../lany-profiles/cloud-auth/profile-cloud-callback-page'

export const oauthLoopbackOutcomeHtml = ({ ok, heading, line }: OauthLoopbackOutcome): string =>
  lanyCallbackOutcome({
    ok,
    heading:
      heading ??
      (ok
        ? translateMain('bots.toolApp.signedIn', 'Signed in')
        : translateMain('auth.callback.couldNotSignIn', 'Couldn’t sign in')),
    line:
      line ??
      (ok
        ? translateMain(
            'auth.callback.closeTabReturnLany',
            'You can close this tab and return to Lany Agent.'
          )
        : translateMain('auth.callback.returnAndTryAgain', 'Return to Lany Agent and try again.'))
  })

export const oauthLoopbackHoldPendingHtml = (): string =>
  lanyCallbackOutcome({
    ok: null,
    heading: translateMain('auth.callback.finishingInLany', 'Finishing in Lany Agent'),
    line: translateMain(
      'auth.callback.checkInLany',
      'Return to Lany Agent to check whether sign-in completed.'
    )
  })

export const oauthLoopbackStrayMessage = (): string =>
  translateMain('auth.callback.nothingToFinish', 'Nothing to finish here. Return to Lany Agent.')
