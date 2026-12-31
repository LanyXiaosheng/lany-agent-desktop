import { Search, Settings, SquarePen, X } from 'lucide-react-native'
import { Pressable, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlmaGlassCircleButton } from '../../components/alma/AlmaFloatingChrome'
import { AlmaGlassSurface } from '../../components/alma/AlmaGlassSurface'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

type Props = {
  searchOpen: boolean
  searchQuery: string
  onSearchOpenChange: (open: boolean) => void
  onSearchQueryChange: (query: string) => void
  onOpenSettings: () => void
  onPressCompose: () => void
}

/**
 * Real Alma 00:00 & 00:56 minimal floating corner controls for Lists Hub:
 * bottom-left `⚙` + `Q` glass circles, bottom-right `✎` compose circle,
 * expanding cleanly into an inline frosted search pill when `Q` is tapped.
 */
export function AlmaListsFloatingCorners({
  searchOpen,
  searchQuery,
  onSearchOpenChange,
  onSearchQueryChange,
  onOpenSettings,
  onPressCompose
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const insets = useSafeAreaInsets()

  return (
    <View pointerEvents="box-none" style={[styles.bar, { bottom: Math.max(insets.bottom, 12) }]}>
      {searchOpen ? (
        <AlmaGlassSurface borderRadius={radii.pill} strong style={styles.searchPill}>
          <View style={styles.searchRow}>
            <Search size={16} color={colors.textMuted} strokeWidth={2} />
            <TextInput
              autoFocus
              value={searchQuery}
              onChangeText={onSearchQueryChange}
              placeholder={t('alma.lists.searchPlaceholder', '搜索对话或工作区…')}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close', '关闭')}
              hitSlop={8}
              onPress={() => {
                onSearchQueryChange('')
                onSearchOpenChange(false)
              }}
            >
              <X size={17} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          </View>
        </AlmaGlassSurface>
      ) : (
        <View style={styles.leftGroup}>
          <AlmaGlassCircleButton
            icon={Settings}
            accessibilityLabel={t('common.settings', '设置')}
            onPress={onOpenSettings}
          />
          <AlmaGlassCircleButton
            icon={Search}
            accessibilityLabel={t('common.search', '搜索')}
            onPress={() => onSearchOpenChange(true)}
          />
        </View>
      )}
      {!searchOpen ? (
        <AlmaGlassCircleButton
          icon={SquarePen}
          accessibilityLabel={t('alma.lists.newChat', '新建对话')}
          onPress={onPressCompose}
        />
      ) : null}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  bar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 20
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  searchPill: {
    flex: 1
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    padding: 0
  }
}))
