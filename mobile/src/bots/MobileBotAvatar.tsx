import { Image, Text, View } from 'react-native'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import type { MobileBotAvatarSource } from './host-bot-row-facts'
import { useBotAvatarUpload } from './bot-avatar-uploads'
import { MobilePorcelainBotGlyph } from './MobilePorcelainBotGlyph'

/** A bot at the top of a page (create, identity, import, share); an inline one, beside rows, takes 48. */
export const BOT_HERO_FACE = 72
export const BOT_INLINE_FACE = 48

/** The bot's picture as the desktop sidebar draws it: a mascot, its upload, or its emoji or initial. */
export function MobileBotAvatar({
  avatar,
  size = 16,
  circular = false
}: {
  avatar: MobileBotAvatarSource
  size?: number
  circular?: boolean
}) {
  const styles = useThemedStyles(stylesSheet)
  const upload = useBotAvatarUpload(
    avatar.kind === 'upload' ? avatar.botId : null,
    avatar.kind === 'upload' ? avatar.avatar : null,
    avatar.kind === 'upload' ? avatar.hostKey : undefined
  )
  const frame = { width: size, height: size, borderRadius: circular ? size / 2 : size / 4 }
  const picture = (uri: string) => (
    <Image source={{ uri }} style={[styles.tile, frame]} accessibilityIgnoresInvertColors />
  )
  if (avatar.kind === 'image') {
    return picture(avatar.uri)
  }
  if (upload) {
    return picture(upload)
  }
  if (avatar.kind !== 'mascot') {
    return (
      <View style={[styles.tile, frame]}>
        <Text style={[styles.letter, { fontSize: Math.round(size * 0.6) }]}>{avatar.text}</Text>
      </View>
    )
  }
  // Render the same animated Porcelain Prism pixel mini-bot companion as the desktop sidebar.
  if (circular) {
    const innerSize = Math.max(12, Math.round(size * 0.86))
    return (
      <View style={[styles.tile, frame]}>
        <MobilePorcelainBotGlyph mascotId={avatar.id} color={avatar.color} size={innerSize} />
      </View>
    )
  }
  return (
    <View style={[styles.livingTile, { width: size, height: size }]}>
      <MobilePorcelainBotGlyph mascotId={avatar.id} color={avatar.color} size={size} />
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgRaised,
    overflow: 'hidden'
  },
  livingTile: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    overflow: 'visible'
  },
  letter: {
    color: colors.textSecondary,
    fontWeight: '600'
  }
}))
