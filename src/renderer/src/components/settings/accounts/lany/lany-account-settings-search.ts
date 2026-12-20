import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../../search/settings-search-keywords'

export const getLanyAccountSettingsSearchEntries = createLocalizedCatalog(() => [
  {
    title: translate('auto.components.settings.lanyAccount.account', 'Lany Agent account'),
    description: translate(
      'auto.components.settings.lanyAccount.searchDescription',
      'Sign in or out of the account used by Artifacts and Lany Agent Relay.'
    ),
    keywords: [
      ...translateSearchKeyword('auto.components.settings.lanyAccount.keywordAccount', 'account'),
      ...translateSearchKeyword('auto.components.settings.lanyAccount.keywordLogin', 'login'),
      ...translateSearchKeyword('auto.components.settings.lanyAccount.keywordLogout', 'logout'),
      ...translateSearchKeyword('auto.components.settings.lanyAccount.keywordSignIn', 'sign in'),
      ...translateSearchKeyword('auto.components.settings.lanyAccount.keywordSignOut', 'sign out'),
      ...translateSearchKeyword('auto.components.settings.lanyAccount.keywordRelay', 'relay'),
      ...translateSearchKeyword('auto.components.settings.lanyAccount.keywordCloud', 'cloud')
    ]
  }
])
