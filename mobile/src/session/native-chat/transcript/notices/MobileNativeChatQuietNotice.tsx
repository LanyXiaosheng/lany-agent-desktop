import { Info } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { INLINE_TEXT_SELECTION } from '../../../../platform/text-selection/inline-text-selection'
import { pressedStyle } from '../../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import {
  chatMetaType,
  noticeLineHit,
  TRANSCRIPT_GLYPH_SLOT,
  TRANSCRIPT_TEXT_INDENT
} from '../messages/mobile-native-chat-message-styles'
import { useMobileNativeChatDisclosure } from '../viewport/mobile-native-chat-disclosure-store'

/**
 * Muted auxiliary transcript notice (memory updates, switched notes, etc.)
 * aligned cleanly on the shared transcript glyph rail with a uniform 13px linear icon.
 */
export function MobileNativeChatQuietNotice({
  children,
  fontScale,
  disclosureKey,
  indented = true,
  onLongPress
}: {
  children: ReactNode
  fontScale: number
  /** Where the transcript remembers that this notice shows whole. */
  disclosureKey?: string
  /** True for standalone transcript rows (shows subtle leading glyph on shared rail). */
  indented?: boolean
  onLongPress?: () => void
}): React.JSX.Element {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const [whole, setWhole] = useMobileNativeChatDisclosure(disclosureKey, false)
  const textStyle = chatMetaType(fontScale)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: whole }}
      onPress={() => setWhole(!whole)}
      onLongPress={onLongPress}
      style={({ pressed }) => [noticeLineHit, styles.row, pressed && pressedStyle]}
    >
      {indented ? (
        <View style={[styles.glyphSlot, { height: textStyle.lineHeight }]}>
          <Info size={13} color={colors.textMuted} strokeWidth={1.8} />
        </View>
      ) : null}
      <Text
        // Selectable text would take the tap that opens the line.
        selectable={whole && INLINE_TEXT_SELECTION}
        numberOfLines={whole ? undefined : 1}
        style={[styles.notice, textStyle]}
      >
        {children}
      </Text>
    </Pressable>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: TRANSCRIPT_TEXT_INDENT - TRANSCRIPT_GLYPH_SLOT
  },
  glyphSlot: {
    width: TRANSCRIPT_GLYPH_SLOT,
    alignItems: 'center',
    justifyContent: 'center'
  },
  notice: {
    flex: 1,
    minWidth: 0,
    color: colors.textMuted
  }
}))
