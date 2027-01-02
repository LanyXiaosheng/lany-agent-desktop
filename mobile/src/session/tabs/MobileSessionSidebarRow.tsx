import { useRef, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native'
import { MotionView } from '../../components/motion/css-transition'
import { ChevronRight, X } from 'lucide-react-native'
import { pressFeedbackStyle } from '../../components/controls/press-feedback'
import { TailClippedText } from '../../components/list/TailClippedText'
import { AgentStateDot } from '../../agents/presentation/AgentStateDot'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { useReduceMotion } from '../../platform/accessibility/use-reduced-motion'
import { radii, spacing, type } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { isPathTitle, type MobileSessionTabRow } from './mobile-session-tab-rows'

/** A sidebar row: tap to go there; × (when given) closes it, › marks a page it opens. The open tab keeps the pressed fill. */
export function SidebarRow({
  accessibilityLabel,
  current = false,
  pane = false,
  closeLabel,
  opensPage = false,
  onPress,
  onClose,
  onCurrentLayout,
  children
}: {
  accessibilityLabel: string
  current?: boolean
  /** A split's pane, indented under its tab. */
  pane?: boolean
  closeLabel?: string
  opensPage?: boolean
  onPress: () => void
  onClose?: () => void
  /** Told where the current row is once it has laid out, so the list can show it. */
  onCurrentLayout?: (row: HostInstance) => void
  children: ReactNode
}) {
  const colors = useMobileColors()
  const reduceMotion = useReduceMotion()
  const sidebarRowStyles = useThemedStyles(sidebarRowStylesSheet)
  const rowRef = useRef<HostInstance>(null)
  return (
    <Pressable
      ref={rowRef}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: current }}
      onPress={onPress}
      onLayout={
        current && onCurrentLayout
          ? () => {
              if (rowRef.current) {
                onCurrentLayout(rowRef.current)
              }
            }
          : undefined
      }
    >
      {({ pressed }) => (
        <MotionView
          style={[
            sidebarRowStyles.row,
            pane && sidebarRowStyles.paneRow,
            current && sidebarRowStyles.rowCurrent,
            pressFeedbackStyle('row', pressed, {
              fill: colors.translucentFill,
              reduceMotion
            })
          ]}
        >
          {children}
          {current ? <View style={sidebarRowStyles.currentDot} /> : null}
          {onClose ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              style={({ pressed: closePressed }) => [
                sidebarRowStyles.close,
                closePressed && sidebarRowStyles.closePressed
              ]}
              onPress={(event) => {
                event.stopPropagation()
                onClose()
              }}
            >
              <X size={13.5} color={colors.textMuted} strokeWidth={1.7} />
            </Pressable>
          ) : opensPage ? (
            <View style={sidebarRowStyles.close}>
              <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.65} />
            </View>
          ) : null}
        </MotionView>
      )}
    </Pressable>
  )
}

/** The tab's mark with its live/attention dot only (history done stays quiet). */
export function SidebarRowMark({
  mark,
  state
}: {
  mark: ReactNode
  state: MobileSessionTabRow['dotState']
}) {
  const sidebarRowStyles = useThemedStyles(sidebarRowStylesSheet)
  const dot =
    state &&
    state !== 'idle' &&
    state !== 'done' &&
    state !== 'interrupted' &&
    state !== 'unverifiable'
      ? state
      : undefined
  return (
    <View style={sidebarRowStyles.mark}>
      {mark}
      {dot ? (
        <View style={sidebarRowStyles.markBadge}>
          <AgentStateDot state={dot} decorative />
        </View>
      ) : null}
    </View>
  )
}

/** The title, bold while unread, and an optional second line (what a waiting agent asks). */
export function SidebarRowText({
  title,
  unread,
  children
}: {
  title: ReactNode
  unread: boolean
  children?: ReactNode
}) {
  const sidebarRowStyles = useThemedStyles(sidebarRowStylesSheet)
  const titleStyle = [sidebarRowStyles.title, unread && sidebarRowStyles.titleUnread]
  return (
    <View style={sidebarRowStyles.text}>
      {typeof title === 'string' && isPathTitle(title) ? (
        <TailClippedText style={titleStyle}>{title}</TailClippedText>
      ) : (
        <Text style={titleStyle} numberOfLines={1}>
          {title}
        </Text>
      )}
      {children}
    </View>
  )
}

/** A waiting agent's ask: the state word in the needs-you colour, then what it wants. */
export function SidebarRowAsk({
  row
}: {
  row: Pick<MobileSessionTabRow, 'stateWord' | 'content' | 'dotState'>
}) {
  const sidebarRowStyles = useThemedStyles(sidebarRowStylesSheet)
  const t = useMobileTranslation()
  if (!row.stateWord && !row.content) {
    return null
  }
  return (
    <Text style={sidebarRowStyles.detail} numberOfLines={1}>
      <Text style={row.dotState === 'failed' ? sidebarRowStyles.failed : sidebarRowStyles.ask}>
        {row.stateWord || t('session.sidebar.needsYou', 'Needs you')}
      </Text>
      {row.content ? ` ${row.content}` : ''}
    </Text>
  )
}

/** A section's label with optional right-aligned quiet action. */
export function SidebarLabel({
  title,
  count,
  action
}: {
  title: string
  count?: number
  action?: ReactNode
}) {
  const sidebarRowStyles = useThemedStyles(sidebarRowStylesSheet)
  return (
    <View style={sidebarRowStyles.labelRow}>
      <View style={sidebarRowStyles.labelLeft}>
        <Text style={sidebarRowStyles.labelText} numberOfLines={1}>
          {title}
        </Text>
        {count ? <Text style={sidebarRowStyles.labelCount}>{count}</Text> : null}
      </View>
      {action}
    </View>
  )
}

const ROW_RADIUS = 12
export const SIDEBAR_MARK_SIZE = 20

export const sidebarRowStylesSheet = themedStyleSheet((colors, scheme) => {
  const cardBg = scheme === 'dark' ? colors.sheetGroup : colors.bgBase
  return {
    card: {
      backgroundColor: cardBg,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderSubtle,
      overflow: 'hidden'
    },
    cardSeparator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator,
      marginLeft: spacing.md + SIDEBAR_MARK_SIZE + spacing.md
    },
    row: {
      position: 'relative',
      minHeight: 46,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      paddingVertical: 10
    },
    rowCurrent: {
      marginHorizontal: 5,
      marginVertical: 3,
      paddingLeft: spacing.md - 5,
      borderRadius: ROW_RADIUS,
      backgroundColor: scheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(28, 28, 33, 0.055)'
    },
    currentDot: {
      width: 6,
      height: 6,
      borderRadius: radii.pill,
      backgroundColor: colors.accentBlue,
      flexShrink: 0
    },
    paneRow: {
      minHeight: 40,
      paddingVertical: spacing.xs,
      paddingLeft: spacing.md + SIDEBAR_MARK_SIZE + spacing.md
    },
    close: {
      width: 40,
      height: 40,
      marginVertical: -10,
      borderRadius: radii.pill,
      alignItems: 'center',
      justifyContent: 'center'
    },
    closePressed: { backgroundColor: colors.translucentFill },
    mark: {
      width: SIDEBAR_MARK_SIZE,
      height: SIDEBAR_MARK_SIZE,
      alignItems: 'center',
      justifyContent: 'center'
    },
    markBadge: {
      position: 'absolute',
      right: -4,
      bottom: -4,
      padding: 2,
      borderRadius: radii.pill,
      backgroundColor: cardBg
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
      paddingTop: spacing.lg,
      paddingBottom: 7
    },
    labelLeft: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.xsm
    },
    labelText: { fontSize: 12.5, lineHeight: 17, fontWeight: '600', color: colors.textMuted },
    labelCount: { fontSize: 12.5, lineHeight: 17, fontWeight: '500', color: colors.textMuted },
    text: { flex: 1, minWidth: 0 },
    title: { ...type.rowTitle, fontSize: 15, fontWeight: '400', color: colors.textPrimary },
    titleUnread: { fontWeight: '600' },
    detail: { fontSize: 13, lineHeight: 18, fontWeight: '400', color: colors.textSecondary },
    quietAction: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: ROW_RADIUS
    },
    quietActionText: {
      fontSize: 12.5,
      lineHeight: 17,
      fontWeight: '500',
      color: colors.textSecondary
    },
    trailingMeta: {
      ...type.meta,
      fontSize: 12.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums']
    },
    ask: { fontWeight: '600', color: colors.agentQuestionText },
    failed: { fontWeight: '600', color: colors.statusRed }
  }
})
