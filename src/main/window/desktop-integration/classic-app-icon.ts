import { app } from 'electron'
import classicIcon from '../../../../resources/icon.png?asset'
import classicWinIcon from '../../../../resources/icon-win.png?asset'
import classicDevIcon from '../../../../resources/icon-dev.png?asset'
import classicDevMacIcon from '../../../../resources/icon-dev-mac.png?asset'

export const classicAppIconPath =
  process.platform === 'win32'
    ? classicWinIcon
    : app.isPackaged
      ? classicIcon
      : process.platform === 'darwin'
        ? classicDevMacIcon
        : classicDevIcon
