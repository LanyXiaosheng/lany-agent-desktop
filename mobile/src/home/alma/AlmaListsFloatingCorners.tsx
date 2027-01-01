import { Search, Settings, SquarePen, X } from 'lucide-react-native'
import { Keyboard, Pressable, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlmaGlassCircleButton } from '../../components/alma/AlmaFloatingChrome'
import { AlmaGlassSurface } from '../../components/alma/AlmaGlassSurface'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { useMobileSessionKeyboardLift } from '../../terminal/session/input-controls/use-mobile-session-keyboard-lift'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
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
 * Reference Fig 1 minimal floating corner dock for Lists Hub:
 * - Bottom-left: single merged hairline frosted capsule `[ ⚙  Q ]`
 * - Bottom-right: independent `✎` frosted circle button
 * - Tapping `Q` expands cleanly into an inline frosted search pill.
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
  const keyboardLift = useMobileSessionKeyboardLift(insets.bottom)
  const bottomOffset =
    searchOpen && keyboardLift > 0 ? keyboardLift + insets.bottom + 10 : Math.max(insets.bottom, 12)

  return (
    <View pointerEvents="box-none" style={[styles.bar, { bottom: bottomOffset }]}>
      {searchOpen ? (
        <AlmaGlassSurface borderRadius={radii.pill} strong style={styles.searchPill}>
          <View style={styles.searchRow}>
            <Search size={16} color={colors.textMuted} strokeWidth={1.65} />
            <TextInput
              autoFocus
              value={searchQuery}
              onChangeText={onSearchQueryChange}
              placeholder={t('alma.lists.searchPlaceholder', '搜索对话或工作区…')}
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
              style={styles.searchInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close', '关闭')}
              hitSlop={8}
              onPress={() => {
                Keyboard.dismiss()
                onSearchQueryChange('')
                onSearchOpenChange(false)
              }}
            >
              <X size={17} color={colors.textSecondary} strokeWidth={1.65} />
            </Pressable>
          </View>
        </AlmaGlassSurface>
      ) : (
        <AlmaGlassSurface borderRadius={radii.pill} intensity={30} style={styles.mergedPill}>
          <View style={styles.mergedRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.settings', '设置')}
              hitSlop={8}
              onPress={() => {
                triggerSelection()
                onOpenSettings()
              }}
              style={({ pressed }) => [styles.mergedIconBtn, pressed && styles.pressed]}
            >
              <Settings size={19} color={colors.textPrimary} strokeWidth={1.65} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.search', '搜索')}
              hitSlop={8}
              onPress={() => {
                triggerSelection()
                onSearchOpenChange(true)
              }}
              style={({ pressed }) => [styles.mergedIconBtn, pressed && styles.pressed]}
            >
              <Search size={18.5} color={colors.textPrimary} strokeWidth={1.65} />
            </Pressable>
          </View>
        </AlmaGlassSurface>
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
  mergedPill: {
    height: 42
  },
  mergedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    paddingHorizontal: 6,
    gap: 4
  },
  mergedIconBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center'
  },
  searchPill: {
    flex: 1
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 42
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    padding: 0
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
