import { CalendarClock, FolderGit2, Inbox, Laptop } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'

export type EmptyIllustrationKind = 'pair' | 'today' | 'routines' | 'workspaces'

const ICONS = {
  pair: Laptop,
  today: Inbox,
  routines: CalendarClock,
  workspaces: FolderGit2
} as const

/**
 * Minimalist circular SVG icon badge for empty states, aligned with the app's
 * monochrome hairline icon language (no heavy raster frames).
 */
export function MobileEmptyIllustration({
  kind,
  size = 52
}: {
  kind: EmptyIllustrationKind
  size?: number
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const Icon = ICONS[kind]
  // Clamp callers that previously passed large raster dimensions down to a refined circular badge.
  const tileSize = Math.min(60, Math.max(44, Math.round(size * 0.5)))
  const iconSize = Math.round(tileSize * 0.46)

  return (
    <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
      <Icon size={iconSize} color={colors.textMuted} strokeWidth={1.6} />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  tile: {
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4
  }
}))
