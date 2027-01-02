import { AlertCircle, AlertTriangle, ChevronRight, CircleCheck, Info } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import type { NativeChatNoticeTone } from '../../../../../../src/shared/native-chat/transcript/notices/native-chat-notice'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { INLINE_TEXT_SELECTION } from '../../../../platform/text-selection/inline-text-selection'
import type { MobilePalette } from '../../../../theme/mobile-theme'
import { useThemedStyles } from '../../../../theme/themed-styles'
import { useMobileColors } from '../../../../theme/use-mobile-color-scheme'
import { scaledType } from '../messages/mobile-native-chat-message-styles'
import { toolStylesSheet } from '../tool-results/mobile-native-chat-tool-styles'
import {
  mobileNativeChatNoticeStylesSheet,
  noticeToneCardStyle
} from './mobile-native-chat-notice-styles'
import { summarizeChatNotice } from './mobile-native-chat-notice-summary'

const TONE_ICONS = { warning: AlertTriangle, error: AlertCircle, notice: Info }

function toneColor(colors: MobilePalette, tone: NativeChatNoticeTone): string {
  return { warning: colors.statusAmber, error: colors.statusRed, notice: colors.textMuted }[tone]
}

/**
 * Compact single-line expandable capsule for errors and warnings in mobile chat.
 * Collapses noisy CLI warnings and verbose API errors down to ~36dp with tap-to-expand details.
 */
export function MobileNativeChatCompactNotice({
  tone,
  muted,
  signedIn,
  shownText,
  repeatCount = 1,
  expanded,
  fontScale,
  hasExtraDetails,
  diagnosticBody,
  recoveryAction,
  onToggle,
  onLongPress
}: {
  tone: NativeChatNoticeTone
  muted: boolean
  signedIn: boolean
  shownText: string
  repeatCount?: number
  expanded: boolean
  fontScale: number
  hasExtraDetails: boolean
  diagnosticBody: ReactNode
  recoveryAction: ReactNode
  onToggle: () => void
  onLongPress?: () => void
}): React.JSX.Element {
  const colors = useMobileColors()
  const styles = useThemedStyles(mobileNativeChatNoticeStylesSheet)
  const toolStyles = useThemedStyles(toolStylesSheet)
  const t = useMobileTranslation()

  const Icon = signedIn ? CircleCheck : TONE_ICONS[tone]
  const accent = toneColor(colors, muted ? 'notice' : tone)
  const summary = summarizeChatNotice(shownText, tone)
  const canExpand = Boolean(summary.collapsible || hasExtraDetails)
  const toggleLabel = expanded
    ? t('common.hideDetails', '收起')
    : t('pullRequest.markdownBlocks.details', '详情')

  return (
    <View style={noticeToneCardStyle(styles, tone, muted)}>
      <Pressable
        accessibilityRole={canExpand ? 'button' : undefined}
        accessibilityState={canExpand ? { expanded } : undefined}
        disabled={!canExpand}
        onPress={canExpand ? onToggle : undefined}
        onLongPress={onLongPress}
        style={({ pressed }) => [
          styles.compactHeader,
          canExpand && pressed && styles.compactHeaderPressed
        ]}
      >
        <Icon size={15 * fontScale} color={accent} strokeWidth={2} />
        <Text
          numberOfLines={expanded ? undefined : 1}
          style={[
            styles.compactHeadline,
            scaledType(13, fontScale, 5),
            { color: muted ? colors.textMuted : accent }
          ]}
        >
          {summary.headline}
        </Text>
        {repeatCount > 1 ? (
          <View style={styles.compactCountBadge}>
            <Text style={[styles.compactCountText, { color: muted ? colors.textMuted : accent }]}>
              {`×${repeatCount}`}
            </Text>
          </View>
        ) : null}
        {canExpand ? (
          <View style={styles.compactChevronWrap}>
            <Text style={styles.compactToggleLabel}>{toggleLabel}</Text>
            <View style={expanded ? toolStyles.caretOpen : undefined}>
              <ChevronRight size={13 * fontScale} color={colors.textMuted} strokeWidth={2} />
            </View>
          </View>
        ) : null}
      </Pressable>

      {recoveryAction ? <View style={styles.compactActions}>{recoveryAction}</View> : null}

      {expanded && canExpand ? (
        <View style={styles.compactDetailBody}>
          {summary.collapsible ? (
            <Text
              selectable={INLINE_TEXT_SELECTION}
              style={[styles.compactFullText, scaledType(12.5, fontScale, 5)]}
            >
              {shownText}
            </Text>
          ) : null}
          {hasExtraDetails ? diagnosticBody : null}
        </View>
      ) : null}
    </View>
  )
}
