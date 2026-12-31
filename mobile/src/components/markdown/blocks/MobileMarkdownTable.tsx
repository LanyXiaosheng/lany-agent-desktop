import { useCallback, useId, useRef, useState, type ReactNode } from 'react'
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle
} from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { hexToRgb } from '../../../../../src/shared/color/rgba-contrast'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { feedback, radii, spacing } from '../../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../../theme/themed-styles'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import type { MarkdownStyles } from '../mobile-markdown-styles'

const SCROLL_EDGE_TOLERANCE = 2
const EDGE_FADE_WIDTH = 28
// oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: react-native-web passes CSS overscrollBehaviorX through to DOM styles; only applied when Platform.OS === 'web'.
const WEB_TABLE_SCROLL_STYLE = { overscrollBehaviorX: 'contain' } as ViewStyle

function transparentColor(color: string): string {
  if (color.startsWith('#')) {
    const [r, g, b] = hexToRgb(color)
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, 0)`
    }
  }
  return 'transparent'
}

function TableEdgeFade({
  edge,
  color
}: {
  edge: 'left' | 'right'
  color: string
}): React.JSX.Element {
  const localStyles = useThemedStyles(tableStylesSheet)
  const gradientId = `markdown-table-fade-${edge}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const edgeStyle = edge === 'right' ? localStyles.edgeFadeRight : localStyles.edgeFadeLeft
  if (Platform.OS === 'web') {
    return (
      <View
        pointerEvents="none"
        style={[
          localStyles.edgeFade,
          edgeStyle,
          // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: react-native-web passes CSS backgroundImage through to DOM styles; guarded by Platform.OS === 'web'.
          {
            backgroundImage: `linear-gradient(to ${edge}, ${transparentColor(color)} 0%, ${color} 100%)`
          } as ViewStyle
        ]}
      />
    )
  }
  return (
    <View pointerEvents="none" style={[localStyles.edgeFade, edgeStyle]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={edge === 'right' ? 0 : 1} />
            <Stop offset="1" stopColor={color} stopOpacity={edge === 'right' ? 1 : 0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>
    </View>
  )
}

/** Framed horizontal table card with minimal Alma header bar and fullscreen expand modal. */
export function MobileMarkdownTable({
  styles,
  children
}: {
  styles: MarkdownStyles
  children: ReactNode
}): React.JSX.Element {
  const localStyles = useThemedStyles(tableStylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const metricsRef = useRef({ containerWidth: 0, contentWidth: 0, scrollX: 0 })
  const [edges, setEdges] = useState({ left: false, right: false })
  const [expanded, setExpanded] = useState(false)

  const syncEdges = useCallback(() => {
    const { containerWidth, contentWidth, scrollX } = metricsRef.current
    const maxScrollX = containerWidth > 0 ? Math.max(0, contentWidth - containerWidth) : 0
    const clampedScrollX = Math.min(Math.max(0, scrollX), maxScrollX)
    const left = maxScrollX > SCROLL_EDGE_TOLERANCE && clampedScrollX > SCROLL_EDGE_TOLERANCE
    const right =
      maxScrollX > SCROLL_EDGE_TOLERANCE && maxScrollX - clampedScrollX > SCROLL_EDGE_TOLERANCE
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }, [])

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      metricsRef.current.containerWidth = event.nativeEvent.layout.width
      syncEdges()
    },
    [syncEdges]
  )

  const handleContentSizeChange = useCallback(
    (width: number) => {
      metricsRef.current.contentWidth = width
      syncEdges()
    },
    [syncEdges]
  )

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
      metricsRef.current.scrollX = contentOffset.x
      if (contentSize.width > 0) {
        metricsRef.current.contentWidth = contentSize.width
      }
      if (layoutMeasurement.width > 0) {
        metricsRef.current.containerWidth = layoutMeasurement.width
      }
      syncEdges()
    },
    [syncEdges]
  )

  return (
    <>
      <View style={localStyles.frame}>
        <View style={localStyles.headerBar}>
          <Text style={localStyles.headerTitle}>{t('chat.markdown.table', '表格')}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chat.markdown.expandTable', '全屏查看表格')}
            hitSlop={8}
            onPress={() => setExpanded(true)}
            style={({ pressed }) => [localStyles.expandButton, pressed && localStyles.pressed]}
          >
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
              <Path
                d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"
                stroke={colors.textMuted}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        </View>
        <View style={localStyles.bodyWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            style={Platform.OS === 'web' ? WEB_TABLE_SCROLL_STYLE : undefined}
            contentContainerStyle={styles.tableScroll}
            onLayout={handleLayout}
            onContentSizeChange={handleContentSizeChange}
            onScroll={handleScroll}
            onScrollEndDrag={handleScroll}
            onMomentumScrollEnd={handleScroll}
          >
            {children}
          </ScrollView>
          {edges.left ? <TableEdgeFade edge="left" color={colors.chatPanel} /> : null}
          {edges.right ? <TableEdgeFade edge="right" color={colors.chatPanel} /> : null}
        </View>
      </View>

      {expanded ? (
        <Modal
          visible={expanded}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setExpanded(false)}
        >
          <View style={localStyles.modalRoot}>
            <View style={localStyles.modalHeader}>
              <Text style={localStyles.modalTitle}>{t('chat.markdown.table', '表格')}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.done', '完成')}
                onPress={() => setExpanded(false)}
                style={({ pressed }) => [localStyles.closeBtn, pressed && localStyles.pressed]}
              >
                <Text style={localStyles.closeLabel}>{t('common.done', '完成')}</Text>
              </Pressable>
            </View>
            <ScrollView
              style={localStyles.modalBody}
              contentContainerStyle={localStyles.modalContent}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator
                contentContainerStyle={styles.tableScroll}
              >
                {children}
              </ScrollView>
            </ScrollView>
          </View>
        </Modal>
      ) : null}
    </>
  )
}

const tableStylesSheet = themedStyleSheet((colors) => ({
  frame: {
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.chatPanel
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    height: 32,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.bgRaised
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted
  },
  expandButton: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center'
  },
  bodyWrap: {
    position: 'relative'
  },
  edgeFade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: EDGE_FADE_WIDTH
  },
  edgeFadeLeft: { left: 0 },
  edgeFadeRight: { right: 0 },
  modalRoot: {
    flex: 1,
    paddingTop: 44,
    paddingBottom: 16,
    backgroundColor: colors.bgBase
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary
  },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  closeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary
  },
  modalBody: {
    flex: 1
  },
  modalContent: {
    padding: spacing.lg
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
