import { useContext } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { Ellipsis } from 'lucide-react-native'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import {
  chatActionButton,
  chatActionEnd,
  chatActionIcon,
  chatActionStart,
  MobileSourceCopyButton
} from '../../../../components/code-presentation/MobileSourceCopyButton'
import { pressedStyle } from '../../../../theme/mobile-theme'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { MobileNativeChatRowOverlaysContext } from './mobile-native-chat-row-overlays'

function formatTurnClock(epochMs: number | null | undefined): string | null {
  if (typeof epochMs !== 'number' || !Number.isFinite(epochMs) || epochMs <= 0) {
    return null
  }
  const date = new Date(epochMs)
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/** Quiet Alma-style turn footer: subtle HH:MM timestamp, Copy, and ⋯ under an agent's reply. */
export function MobileNativeChatResponseActions({
  message,
  copyText
}: {
  message: NativeChatMessage
  copyText: string
}): React.JSX.Element {
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const { openActions } = useContext(MobileNativeChatRowOverlaysContext)
  const clock = formatTurnClock(message.completedAt ?? message.timestamp)
  return (
    <>
      {clock ? (
        <Text style={[styles.clock, { color: colors.textMuted }]} numberOfLines={1}>
          {clock}
        </Text>
      ) : null}
      {copyText.length > 0 ? (
        <MobileSourceCopyButton
          key={message.id}
          text={copyText}
          chatAction
          accessibilityLabel={t('chat.message.copyMessage', 'Copy message')}
        />
      ) : null}
      <Pressable
        style={({ pressed }) => [
          chatActionButton,
          copyText.length === 0 && !clock && chatActionStart,
          chatActionEnd,
          pressed && pressedStyle
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('chat.message.moreActions', 'More actions')}
        onPress={() => openActions(message, 'press')}
      >
        <Ellipsis {...chatActionIcon} color={colors.textMuted} />
      </Pressable>
    </>
  )
}

const styles = StyleSheet.create({
  clock: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
    marginRight: 6
  }
})
