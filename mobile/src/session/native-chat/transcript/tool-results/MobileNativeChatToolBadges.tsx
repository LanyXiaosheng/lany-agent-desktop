import { StyleSheet, View } from 'react-native'
import { nativeChatToolRunClauses } from '../../../../../../src/shared/native-chat/tools/native-chat-tool-run-sentence'
import type { NativeChatToolCallBlock } from '../../../../../../src/shared/native-chat/native-chat-types'
import {
  NATIVE_CHAT_TOOL_ICON_NAMES,
  type NativeChatToolIconName
} from '../../../../../../src/shared/native-chat/tools/native-chat-tool-icon'
import { radii } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import { LoadingSpinner } from '../../../../components/feedback/LoadingSpinner'
import { MobileNativeChatToolGlyph } from './MobileNativeChatToolIcon'

export function collectToolRunBadgeIcons(
  calls: readonly NativeChatToolCallBlock[],
  headerIcon: NativeChatToolIconName | null | undefined
): NativeChatToolIconName[] {
  const unique: NativeChatToolIconName[] = []
  if (headerIcon) {
    unique.push(headerIcon)
  }
  for (const clause of nativeChatToolRunClauses(calls)) {
    const iconName = NATIVE_CHAT_TOOL_ICON_NAMES[clause.category]
    if (!unique.includes(iconName)) {
      unique.push(iconName)
    }
    if (unique.length >= 2) {
      break
    }
  }
  return unique.slice(0, 2)
}

/** Real Alma Image 6-7 compact stacked circular outline tool icon badges. */
export function MobileNativeChatToolBadges({
  live,
  failed,
  icons,
  fontScale,
  iconSize
}: {
  live: boolean
  failed: boolean
  icons: readonly NativeChatToolIconName[]
  fontScale: number
  iconSize: number
}): React.JSX.Element | null {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  if (live) {
    return (
      <View style={styles.badgeCircle}>
        <LoadingSpinner size={12 * fontScale} color={colors.textMuted} />
      </View>
    )
  }
  if (icons.length === 0) {
    return null
  }
  return (
    <View style={styles.badgeRow}>
      {icons.map((name, idx) => (
        <View key={name} style={[styles.badgeCircle, idx > 0 && styles.badgeOverlap]}>
          <MobileNativeChatToolGlyph
            name={failed && idx === 0 ? 'alert' : name}
            size={Math.min(13, iconSize * 0.8)}
            color={failed && idx === 0 ? colors.statusRed : colors.textSecondary}
          />
        </View>
      ))}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  badgeCircle: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badgeOverlap: {
    marginLeft: -4
  }
}))
