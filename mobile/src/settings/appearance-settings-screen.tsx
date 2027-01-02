import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { ListRow } from '../components/list/ListGroup'
import { MobileSwitch } from '../components/controls/MobileSwitch'
import {
  setMobileAppearancePreference,
  useMobileAppearancePreference,
  type MobileAppearancePreference
} from '../theme/mobile-appearance'
import {
  setMobileThemeStyle,
  useMobileThemeStyle,
  type MobileThemeStyle
} from '../theme/mobile-theme-style'
import type { UsagePercentageDisplay } from '../../../src/shared/agent-usage/display/usage-percentage-display'
import {
  setUsagePercentageDisplay,
  useUsagePercentageDisplay
} from '../accounts/usage/usage-percentage-display-preference'
import {
  setFileExplorerCompactFolders,
  useFileExplorerCompactFolders
} from '../files/explorer/file-explorer-compact-folders-preference'
import type { Translate } from '../i18n/mobile-i18n'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { SettingsScreen, SettingsSection } from './settings-screen-frame'
import { UiLanguageSettingsSection } from './ui-language-settings-section'

export function appearanceOptions(
  t: Translate
): { value: MobileAppearancePreference; label: string }[] {
  return [
    { value: 'system', label: t('settings.appearance.theme.system', 'System') },
    { value: 'light', label: t('settings.appearance.theme.light', 'Light') },
    { value: 'dark', label: t('settings.appearance.theme.dark', 'Dark') }
  ]
}

function themeStyleOptions(t: Translate): {
  value: MobileThemeStyle
  label: string
  subtitle: string
  primarySwatch: string
  accentSwatch: string
}[] {
  return [
    {
      value: 'liquid',
      label: t('settings.appearance.style.liquid', '液态毛玻璃（默认）'),
      subtitle: t('settings.appearance.style.liquidDesc', '保留经典通透毛玻璃与纯净留白'),
      primarySwatch: '#F3F3F5',
      accentSwatch: '#007AFF'
    },
    {
      value: 'porcelain',
      label: t('settings.appearance.style.porcelain', '瓷白微晶 Porcelain'),
      subtitle: t('settings.appearance.style.porcelainDesc', '冷陶瓷微蓝层次与克制蓝宝石高光'),
      primarySwatch: '#F4F6FA',
      accentSwatch: '#2563EB'
    },
    {
      value: 'obsidian',
      label: t('settings.appearance.style.obsidian', '黑曜棱镜 Obsidian'),
      subtitle: t('settings.appearance.style.obsidianDesc', '高对比电靛蓝点缀与棱镜深邃层次'),
      primarySwatch: '#11131A',
      accentSwatch: '#5865F2'
    }
  ]
}

function usageDisplayOptions(t: Translate): { value: UsagePercentageDisplay; label: string }[] {
  return [
    { value: 'used', label: t('settings.appearance.usage.used', 'Used') },
    { value: 'remaining', label: t('settings.appearance.usage.remaining', 'Remaining') }
  ]
}

export default function AppearanceSettingsScreen() {
  const t = useMobileTranslation()
  const router = useRouter()
  const styles = useThemedStyles(stylesSheet)
  const preference = useMobileAppearancePreference()
  const themeStyle = useMobileThemeStyle()
  const usageDisplay = useUsagePercentageDisplay()
  const compactFolders = useFileExplorerCompactFolders()
  const compactFoldersLabel = t('settings.appearance.files.compactFolders', 'Compact folders')

  return (
    <SettingsScreen
      title={t('settings.appearance.title', 'Appearance')}
      onBack={() => router.back()}
    >
      <SettingsSection
        first
        radioGroup
        title={t('settings.appearance.theme.heading', 'Theme')}
        footer={t(
          'settings.appearance.theme.description',
          'System follows this device’s light or dark setting.'
        )}
      >
        {appearanceOptions(t).map(({ value, label }) => (
          <ListRow
            key={value}
            title={label}
            selected={preference === value}
            onPress={() => {
              void setMobileAppearancePreference(value).catch(() => {})
            }}
          />
        ))}
      </SettingsSection>

      <SettingsSection
        radioGroup
        title={t('settings.appearance.style.heading', '界面风格')}
        footer={t(
          'settings.appearance.style.description',
          '切换色彩层次与强调色预设，默认保持当前液态毛玻璃体验。'
        )}
      >
        {themeStyleOptions(t).map((option) => (
          <ListRow
            key={option.value}
            title={option.label}
            subtitle={option.subtitle}
            selected={themeStyle === option.value}
            leading={
              <View style={[styles.swatchRing, { backgroundColor: option.primarySwatch }]}>
                <View style={[styles.swatchDot, { backgroundColor: option.accentSwatch }]} />
              </View>
            }
            onPress={() => {
              void setMobileThemeStyle(option.value).catch(() => {})
            }}
          />
        ))}
      </SettingsSection>

      <SettingsSection
        radioGroup
        title={t('settings.appearance.usage.heading', 'Usage percentages')}
        footer={t(
          'settings.appearance.usage.description',
          'Usage bars on Home and Accounts show how much of each limit is used or left. Saved on this phone.'
        )}
      >
        {usageDisplayOptions(t).map(({ value, label }) => (
          <ListRow
            key={value}
            title={label}
            selected={usageDisplay === value}
            onPress={() => setUsagePercentageDisplay(value)}
          />
        ))}
      </SettingsSection>

      <SettingsSection
        title={t('settings.appearance.files.heading', 'Files')}
        footer={t(
          'settings.appearance.files.compactFoldersDescription',
          'Show nested folders in one row, like src/main/kotlin.'
        )}
      >
        <ListRow
          title={compactFoldersLabel}
          accessory={
            <MobileSwitch
              accessibilityLabel={compactFoldersLabel}
              value={compactFolders}
              onValueChange={setFileExplorerCompactFolders}
            />
          }
        />
      </SettingsSection>

      <UiLanguageSettingsSection />
    </SettingsScreen>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  swatchRing: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle
  },
  swatchDot: {
    width: 10,
    height: 10,
    borderRadius: 5
  }
}))
