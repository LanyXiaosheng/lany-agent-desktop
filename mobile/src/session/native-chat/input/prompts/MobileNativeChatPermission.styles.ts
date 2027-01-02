import { Platform, StyleSheet, type ViewStyle } from 'react-native'
import { radii, spacing, type } from '../../../../theme/mobile-theme'
import { themedStyleSheet } from '../../../../theme/themed-styles'

const CARD_PADDING = spacing.lg
const BUTTON_MIN_HEIGHT = 42
const MIN_TOUCH_TARGET = 40
const MORE_ICON_SIZE = 17

const WEB_CARD_LIGHT = {
  backdropFilter: 'blur(24px) saturate(1.7)',
  WebkitBackdropFilter: 'blur(24px) saturate(1.7)',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 10px 30px rgba(28, 28, 33, 0.08), 0 2px 6px rgba(28, 28, 33, 0.04)'
} as unknown as ViewStyle

const WEB_CARD_DARK = {
  backdropFilter: 'blur(24px) saturate(1.6)',
  WebkitBackdropFilter: 'blur(24px) saturate(1.6)',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 12px 34px rgba(0, 0, 0, 0.42), 0 2px 6px rgba(0, 0, 0, 0.24)'
} as unknown as ViewStyle

export const mobileNativeChatPermissionStylesSheet = themedStyleSheet((colors, scheme) => {
  const isDark = scheme === 'dark'
  return {
    card: {
      borderRadius: 24,
      backgroundColor:
        Platform.OS === 'web'
          ? isDark
            ? 'rgba(24, 27, 35, 0.88)'
            : 'rgba(255, 255, 255, 0.90)'
          : colors.bgBase,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(28, 28, 33, 0.09)',
      ...(Platform.OS === 'web' ? (isDark ? WEB_CARD_DARK : WEB_CARD_LIGHT) : {})
    },
    scroll: {
      paddingHorizontal: CARD_PADDING,
      paddingTop: 14
    },
    scrollContent: {
      gap: 10
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8
    },
    badgePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      alignSelf: 'flex-start',
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: radii.pill,
      backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(217, 119, 6, 0.09)'
    },
    badgePillPlan: {
      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(37, 99, 235, 0.09)'
    },
    badgeDot: {
      width: 6,
      height: 6,
      borderRadius: radii.pill,
      backgroundColor: colors.agentQuestion
    },
    badgeDotPlan: {
      backgroundColor: colors.accentBlue
    },
    badgeText: {
      fontSize: 11.5,
      lineHeight: 15,
      fontWeight: '600',
      color: colors.agentQuestionText
    },
    badgeTextPlan: {
      color: colors.accentBlue
    },
    titleText: {
      ...type.rowTitle,
      fontSize: 15.5,
      lineHeight: 21,
      fontWeight: '600',
      letterSpacing: -0.2,
      color: colors.textPrimary
    },
    moreButton: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      borderRadius: radii.pill,
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: (type.rowTitle.lineHeight - MIN_TOUCH_TARGET) / 2
    },
    moreButtonFlushEnd: {
      marginEnd: -(MIN_TOUCH_TARGET - MORE_ICON_SIZE) / 2 - 2
    },
    answersScroll: {
      flexGrow: 0,
      flexShrink: 1
    },
    answers: {
      paddingHorizontal: CARD_PADDING
    },
    twoButtonRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12
    },
    twoButton: {
      flex: 1,
      minWidth: 0
    },
    options: {
      marginTop: 12,
      gap: 8
    },
    option: {
      minHeight: BUTTON_MIN_HEIGHT,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: radii.pill,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(28, 28, 33, 0.055)',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(28, 28, 33, 0.07)'
    },
    optionDestructive: {
      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(220, 38, 38, 0.065)',
      borderColor: isDark ? 'rgba(248, 113, 113, 0.22)' : 'rgba(220, 38, 38, 0.14)'
    },
    optionPrimary: {
      backgroundColor: colors.surfaceBright,
      borderColor: colors.surfaceBright
    },
    optionPrimaryPlan: {
      backgroundColor: colors.accentBlue,
      borderColor: colors.accentBlue
    },
    optionTitle: {
      textAlign: 'center',
      fontSize: 14.5,
      lineHeight: 19,
      fontWeight: '600',
      color: colors.textPrimary
    },
    optionTitlePrimary: {
      color: colors.bgBase,
      fontWeight: '600'
    },
    optionTitlePrimaryPlan: {
      color: colors.onAccent,
      fontWeight: '600'
    },
    optionTitleDestructive: {
      color: colors.answerCardDestructiveText
    },
    footer: {
      marginTop: spacing.sm,
      paddingLeft: CARD_PADDING,
      paddingRight: CARD_PADDING,
      paddingBottom: 14
    },
    footerAboveReply: {
      paddingBottom: 0
    },
    bottomPad: {
      height: 14
    }
  }
})
