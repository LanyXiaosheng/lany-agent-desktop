import { StyleSheet, type ViewStyle } from 'react-native'
import { feedback, radii, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet } from '../../../theme/themed-styles'

export const MODE_TRACK_PADDING = 3
export const MODE_TRACK_HEIGHT = 34

export const WEB_MODE_TRACK_LIGHT = {
  backdropFilter: 'blur(20px) saturate(1.6)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.6)'
} as unknown as ViewStyle

export const WEB_MODE_TRACK_DARK = {
  backdropFilter: 'blur(20px) saturate(1.55)',
  WebkitBackdropFilter: 'blur(20px) saturate(1.55)'
} as unknown as ViewStyle

export const WEB_MODE_SLIDE_TRANSITION = {
  transition: 'transform 320ms cubic-bezier(0.26, 1.38, 0.52, 1), width 180ms ease'
} as unknown as ViewStyle

export const WEB_MODE_STRETCH_IN = {
  transition: 'transform 125ms cubic-bezier(0.22, 1, 0.36, 1)'
} as unknown as ViewStyle

export const WEB_MODE_STRETCH_OUT = {
  transition: 'transform 260ms cubic-bezier(0.34, 1.62, 0.54, 1)'
} as unknown as ViewStyle

export const WEB_MODE_THUMB_LIGHT = {
  boxShadow: '0 1px 4px rgba(28, 28, 33, 0.08), 0 3px 10px rgba(28, 28, 33, 0.04)'
} as unknown as ViewStyle

export const WEB_MODE_THUMB_DARK = {
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.32)'
} as unknown as ViewStyle

export const almaChatFloatingModePillStylesSheet = themedStyleSheet((colors, scheme) => {
  const isDark = scheme === 'dark'
  return {
    row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
    toggleTrack: {
      position: 'relative',
      flexDirection: 'row',
      alignItems: 'center',
      height: MODE_TRACK_HEIGHT,
      padding: MODE_TRACK_PADDING,
      borderRadius: radii.pill,
      overflow: 'hidden',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(28, 28, 33, 0.06)',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(28, 28, 33, 0.075)'
    },
    toggleTrackOverBlur: {
      backgroundColor: isDark ? 'rgba(24, 27, 35, 0.56)' : 'rgba(242, 242, 245, 0.66)'
    },
    thumbSlot: {
      position: 'absolute',
      top: MODE_TRACK_PADDING,
      bottom: MODE_TRACK_PADDING,
      left: MODE_TRACK_PADDING
    },
    thumbBody: {
      width: '100%',
      height: '100%',
      borderRadius: radii.pill,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.97)',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(28, 28, 33, 0.05)'
    },
    thumbBodyPlan: {
      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.24)' : 'rgba(244, 248, 255, 0.98)',
      borderColor: isDark ? 'rgba(96, 165, 250, 0.34)' : 'rgba(37, 99, 235, 0.20)'
    },
    thumbIosShadow: {
      shadowColor: '#1c1c21',
      shadowOpacity: 0.08,
      shadowRadius: 5,
      shadowOffset: { width: 0, height: 1 }
    },
    toggleSegment: {
      minWidth: 68,
      height: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingHorizontal: 11,
      zIndex: 1
    },
    toggleSegmentPressed: { opacity: feedback.pressedOpacity, transform: [{ scale: 0.96 }] },
    toggleLabel: {
      fontSize: 13,
      lineHeight: 17,
      fontWeight: '500',
      color: isDark ? '#9b9ba4' : '#6e6e76'
    },
    toggleLabelActive: { color: colors.textPrimary, fontWeight: '600' },
    toggleLabelPlan: { color: colors.accentBlue, fontWeight: '600' },
    pillGlass: { alignSelf: 'flex-start' },
    pillButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      height: 34,
      paddingLeft: 12,
      paddingRight: 10
    },
    pillIconSlot: {
      width: 14,
      height: 14,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center'
    },
    pillChevronSlot: {
      width: 14,
      height: 14,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center'
    },
    label: { fontSize: 13.5, lineHeight: 18, fontWeight: '600', color: colors.textPrimary },
    pressed: { opacity: feedback.pressedOpacity, transform: [{ scale: 0.96 }] },
    backdropRoot: { flex: 1 },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'transparent' },
    popover: { position: 'absolute', left: spacing.lg, width: 256 },
    menuSectionTitle: {
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '500',
      color: colors.textMuted,
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 6
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      minHeight: 50,
      paddingHorizontal: 16,
      paddingVertical: 8
    },
    menuRowPressed: { backgroundColor: colors.bgRaised },
    menuCopy: { flex: 1, minWidth: 0, gap: 2 },
    menuTitle: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: colors.textPrimary },
    menuSub: { fontSize: 12.5, lineHeight: 16, color: colors.textMuted },
    checkSlot: { width: 18, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }
  }
})
