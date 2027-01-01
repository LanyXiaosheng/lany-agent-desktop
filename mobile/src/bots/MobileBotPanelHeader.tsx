// The Items page's bar aligned with Reference Fig 3:
// symmetrical 40dp hairline glass circles + centered 2-line glass title pill + unified AlmaUnifiedSegmentControl.
import type { Animated } from 'react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { ChevronLeft, ListFilter, Settings, X } from 'lucide-react-native'
import { AlmaGlassSurface } from '../components/alma/AlmaGlassSurface'
import {
  AlmaUnifiedSegmentControl,
  type AlmaUnifiedSegmentOption
} from '../components/alma/AlmaUnifiedSegmentControl'
import { NavBar } from '../components/nav-bar/NavBar'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { triggerSelection } from '../platform/haptics/haptics'
import { feedback, radii, spacing } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { useMobileColors } from '../theme/use-mobile-color-scheme'

export type PanelTab = 'items' | 'chats' | 'files'

export function MobileBotPanelHeader(props: {
  name: string
  sub: string
  docked: boolean
  onBack: () => void
  tab: PanelTab
  onTab: (tab: PanelTab) => void
  needsYou: number
  /** Items show only what needs you. */
  needsYouOnly: boolean
  onNeedsYouOnly: () => void
  onSettings: () => void
  dividerOpacity?: Animated.AnimatedInterpolation<number>
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const { needsYou } = props
  const segments: readonly AlmaUnifiedSegmentOption<PanelTab>[] = [
    {
      id: 'items',
      label: t('bots.items.tab', '事项'),
      badge: needsYou
    },
    { id: 'chats', label: t('bots.panel.chats', '聊天') },
    { id: 'files', label: t('bots.panel.files', '文件') }
  ]

  const BackIcon = props.docked ? X : ChevronLeft
  const backLabel = props.docked
    ? t('components.sheetHeader.close', 'Close')
    : t('common.back', 'Back')

  const leading = (
    <AlmaGlassSurface borderRadius={20} intensity={28} style={styles.glassCircle}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        hitSlop={8}
        onPress={() => {
          triggerSelection()
          props.onBack()
        }}
        style={({ pressed }) => [styles.circlePress, pressed && styles.pressed]}
      >
        <BackIcon size={19} color={colors.textPrimary} strokeWidth={1.65} />
      </Pressable>
    </AlmaGlassSurface>
  )

  const center = (
    <AlmaGlassSurface borderRadius={22} intensity={28} style={styles.titlePill}>
      <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
        {props.name}
      </Text>
      {props.sub ? (
        <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">
          {props.sub}
        </Text>
      ) : null}
    </AlmaGlassSurface>
  )

  const trailing =
    props.tab === 'items' ? (
      <AlmaGlassSurface borderRadius={radii.pill} intensity={28} style={styles.mergedPill}>
        <View style={styles.mergedRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('bots.items.filter.needsYou', 'Needs you only')}
            accessibilityState={{ selected: props.needsYouOnly }}
            hitSlop={6}
            onPress={() => {
              triggerSelection()
              props.onNeedsYouOnly()
            }}
            style={({ pressed }) => [styles.mergedBtn, pressed && styles.pressed]}
          >
            <ListFilter
              size={18}
              color={props.needsYouOnly ? colors.accentBlue : colors.textPrimary}
              strokeWidth={1.65}
            />
          </Pressable>
          <View style={styles.mergedDivider} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('bots.sheet.settings', 'Settings')}
            hitSlop={6}
            onPress={() => {
              triggerSelection()
              props.onSettings()
            }}
            style={({ pressed }) => [styles.mergedBtn, pressed && styles.pressed]}
          >
            <Settings size={18} color={colors.textPrimary} strokeWidth={1.65} />
          </Pressable>
        </View>
      </AlmaGlassSurface>
    ) : (
      <AlmaGlassSurface borderRadius={20} intensity={28} style={styles.glassCircle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('bots.sheet.settings', 'Settings')}
          hitSlop={8}
          onPress={() => {
            triggerSelection()
            props.onSettings()
          }}
          style={({ pressed }) => [styles.circlePress, pressed && styles.pressed]}
        >
          <Settings size={18.5} color={colors.textPrimary} strokeWidth={1.65} />
        </Pressable>
      </AlmaGlassSurface>
    )

  return (
    <NavBar
      leading={leading}
      center={center}
      trailing={trailing}
      grouped
      dividerOpacity={props.dividerOpacity}
      style={styles.bar}
      accessory={
        <View style={styles.segmentWrap}>
          <AlmaUnifiedSegmentControl options={segments} value={props.tab} onChange={props.onTab} />
        </View>
      }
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
  titlePill: {
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%'
  },
  title: {
    maxWidth: '100%',
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center'
  },
  subtitle: {
    maxWidth: '100%',
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.textMuted,
    textAlign: 'center'
  },
  mergedPill: {
    height: 40
  },
  mergedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    paddingHorizontal: 4
  },
  mergedBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center'
  },
  mergedDivider: {
    width: StyleSheet.hairlineWidth,
    height: 16,
    backgroundColor: colors.separator
  },
  segmentWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: 3
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
