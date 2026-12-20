import type { NativeChatLanyStopSay } from '../../../../../../src/shared/native-chat/transcript/continuation/native-chat-lany-stop-words'
import type { Translate } from '../../../../i18n/mobile-i18n'

export function nativeChatLanyStopSay(t: Translate): NativeChatLanyStopSay {
  return (id, machine) => {
    const copy = {
      update: () =>
        t(
          'chat.lanyStop.update',
          'Lany Agent on {{machine}} restarted for an update while this response was in progress.',
          { machine }
        ),
      quit: () =>
        t(
          'chat.lanyStop.quit',
          'Lany Agent on {{machine}} was closed while this response was in progress.',
          { machine }
        ),
      crash: () =>
        t(
          'chat.lanyStop.crash',
          'Lany Agent on {{machine}} stopped unexpectedly while this response was in progress.',
          { machine }
        ),
      reboot: () =>
        t('chat.lanyStop.reboot', '{{machine}} restarted while this response was in progress.', {
          machine
        }),
      rebootUnnamed: () =>
        t(
          'chat.lanyStop.rebootUnnamed',
          'The remote server restarted while this response was in progress.'
        ),
      remote: () =>
        t(
          'chat.lanyStop.remote',
          'Lany Agent on {{machine}} stopped while this response was in progress.',
          { machine }
        ),
      canContinue: () => t('chat.lanyStop.canContinue', 'You can continue in this conversation.'),
      unnamedServer: () => t('chat.lanyStop.unnamedServer', 'the remote server')
    }
    return copy[id]()
  }
}
