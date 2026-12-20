import { translate } from '@/i18n/i18n'
import {
  NATIVE_CHAT_LANY_STOP_COPY as COPY,
  type NativeChatLanyStopCopyId,
  type NativeChatLanyStopSay
} from '../../../../../../shared/native-chat/transcript/continuation/native-chat-lany-stop-words'

const PIECES: Record<NativeChatLanyStopCopyId, (machine: string | undefined) => string> = {
  update: (machine) =>
    translate('components.native-chat.notices.lanyStopUpdate', COPY.update, { machine }),
  quit: (machine) =>
    translate('components.native-chat.notices.lanyStopQuit', COPY.quit, { machine }),
  crash: (machine) =>
    translate('components.native-chat.notices.lanyStopCrash', COPY.crash, { machine }),
  reboot: (machine) =>
    translate('components.native-chat.notices.lanyStopReboot', COPY.reboot, { machine }),
  rebootUnnamed: () =>
    translate('components.native-chat.notices.lanyStopRebootUnnamed', COPY.rebootUnnamed),
  remote: (machine) =>
    translate('components.native-chat.notices.lanyStopRemote', COPY.remote, { machine }),
  canContinue: () =>
    translate('components.native-chat.notices.lanyStopCanContinue', COPY.canContinue),
  unnamedServer: () =>
    translate('components.native-chat.notices.lanyStopUnnamedServer', COPY.unnamedServer)
}

export const sayNativeChatLanyStopTranslated: NativeChatLanyStopSay = (id, machine) =>
  PIECES[id](machine)
