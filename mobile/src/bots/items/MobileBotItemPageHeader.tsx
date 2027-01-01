// The item page's header: symmetrical 40dp frosted glass `<` button + centered glass capsule.
import { ChevronLeft } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import {
  formatBotItemNumber,
  isBotItemLive,
  type BotItem
} from '../../../../src/shared/bots/bot-items'
import { botItemStatusName } from '../../../../src/shared/bots/bot-item-status-name'
import { AlmaGlassSurface } from '../../components/alma/AlmaGlassSurface'
import { NavBar } from '../../components/nav-bar/NavBar'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { MobileBotItemStatusIcon } from './MobileBotItemStatusIcon'
import type { PhoneBotItemStepper } from './use-phone-bot-item-walk'

export function MobileBotItemPageHeader({
  item,
  stepper,
  titleScrolledAway = false,
  onBack,
  onTitlePress
}: {
  /** Null while it loads or when it couldn't be read. */
  item: BotItem | null
  /** Only while the step row is hidden, so the place isn't shown twice. */
  stepper: PhoneBotItemStepper | null
  titleScrolledAway?: boolean
  onBack: () => void
  onTitlePress?: () => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const subtitle = [
    item ? botItemStatusName(item.status, t) : null,
    stepper
      ? t('bots.items.view.placeOf', '{{index}} of {{total}}', {
          index: stepper.index,
          total: stepper.total
        })
      : null
  ]
    .filter((part) => part !== null)
    .join(' · ')
  const numberTitle = item ? formatBotItemNumber(item.number) : t('bots.items.view.title', 'Item')
  const titleText = item && titleScrolledAway ? item.title : numberTitle
  const titleA11y =
    item && !titleScrolledAway
      ? t('bots.items.view.numberLabel', 'Item {{number}}', { number: item.number })
      : titleText

  const leading = (
    <AlmaGlassSurface borderRadius={20} intensity={28} style={styles.glassCircle}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('bots.panel.backTo', 'Back to {{name}}', {
          name: t('bots.items.tab', 'Items')
        })}
        hitSlop={8}
        onPress={() => {
          triggerSelection()
          onBack()
        }}
        style={({ pressed }) => [styles.circlePress, pressed && styles.pressed]}
      >
        <ChevronLeft size={19} color={colors.textPrimary} strokeWidth={1.65} />
      </Pressable>
    </AlmaGlassSurface>
  )

  const center = (
    <Pressable
      disabled={!onTitlePress}
      accessibilityRole={onTitlePress ? 'button' : 'header'}
      accessibilityLabel={titleA11y}
      onPress={onTitlePress}
      style={({ pressed }) => [styles.centerPress, pressed && onTitlePress && styles.pressed]}
    >
      <AlmaGlassSurface
        borderRadius={22}
        intensity={28}
        style={[styles.titlePill, titleScrolledAway && styles.titlePillExpanded]}
      >
        <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
          {titleText}
        </Text>
        {subtitle ? (
          <View style={styles.subRow}>
            {item ? (
              <MobileBotItemStatusIcon status={item.status} live={isBotItemLive(item)} />
            ) : null}
            <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">
              {subtitle}
            </Text>
          </View>
        ) : null}
      </AlmaGlassSurface>
    </Pressable>
  )

  return (
    <NavBar
      leading={leading}
      center={center}
      trailing={<View style={styles.trailingSpacer} />}
      grouped
      style={styles.bar}
    />
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  bar: { backgroundColor: colors.sheetSurface },
  glassCircle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center'
  },
  circlePress: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center'
  },
  trailingSpacer: {
    width: 40,
    height: 40
  },
  centerPress: {
    maxWidth: '100%',
    minWidth: 0,
    alignItems: 'center'
  },
  titlePill: {
    minWidth: 112,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1
  },
  titlePillExpanded: {
    width: 216,
    maxWidth: '100%'
  },
  title: {
    width: '100%',
    maxWidth: '100%',
    textAlign: 'center',
    fontSize: 14.5,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textPrimary
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    gap: 5
  },
  subtitle: {
    flexShrink: 1,
    fontSize: 11.5,
    lineHeight: 14,
    color: colors.textMuted
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
