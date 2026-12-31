import { ChevronDown, ChevronUp, TextWrap } from 'lucide-react-native'
import { memo, useContext, useMemo } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useMobileTranslation } from '../../../i18n/use-mobile-translation'
import { highlightMobileCode } from '../../../files/session-documents/mobile-file-syntax'
import {
  MobileNativeChatMarkdownRowKeyContext,
  useMobileNativeChatDisclosure
} from '../../../session/native-chat/transcript/viewport/mobile-native-chat-disclosure-store'
import { pressedStyle } from '../../../theme/mobile-theme'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import { MobileSyntaxSegments } from '../../code-presentation/MobileSyntaxSegments'
import {
  chatActionIcon,
  MobileSourceCopyButton,
  paddedIconButton
} from '../../code-presentation/MobileSourceCopyButton'
import { scaledMarkdownText, stylesSheet } from '../mobile-markdown-styles'
import { MarkdownText } from '../mobile-markdown-text'
import { useThemedStyles } from '../../../theme/themed-styles'

const FOLD_THRESHOLD_LINES = 8
const FOLD_PREVIEW_LINES = 6

function countCodeLines(code: string): number {
  let count = 1
  for (let index = code.indexOf('\n'); index !== -1; index = code.indexOf('\n', index + 1)) {
    count += 1
  }
  return count
}

export const MobileMarkdownCodeBlock = memo(function MobileMarkdownCodeBlock({
  code,
  language,
  codeText,
  textScale,
  sourceLine,
  streaming = false
}: {
  code: string
  language: string | undefined
  /** The ramp's code size and leading. */
  codeText: { fontSize: number; lineHeight: number }
  textScale: number
  /** The fence's line in the message; with the chat row it names this block's wrap choice. */
  sourceLine?: number
  /** Defer full lowlight highlighting while an open code fence is actively streaming tokens. */
  streaming?: boolean
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const t = useMobileTranslation()
  // In chat the transcript keeps wrap & fold choices, never persisted; elsewhere local.
  const rowKey = useContext(MobileNativeChatMarkdownRowKeyContext)
  const [wrapped, setWrapped] = useMobileNativeChatDisclosure(
    rowKey && sourceLine !== undefined ? `code-wrap:${rowKey}:${sourceLine}` : undefined,
    false
  )
  const [expanded, setExpanded] = useMobileNativeChatDisclosure(
    rowKey && sourceLine !== undefined ? `code-open:${rowKey}:${sourceLine}` : undefined,
    false
  )
  const totalLines = useMemo(() => countCodeLines(code), [code])
  const foldable = !streaming && totalLines > FOLD_THRESHOLD_LINES
  const shownCode = useMemo(
    () => (foldable && !expanded ? code.split('\n').slice(0, FOLD_PREVIEW_LINES).join('\n') : code),
    [code, expanded, foldable]
  )
  const shownLineCount = foldable && !expanded ? FOLD_PREVIEW_LINES : totalLines
  const segments = useMemo(
    () =>
      !streaming && language
        ? highlightMobileCode(shownCode, language.toLowerCase()).segments
        : null,
    [shownCode, language, streaming]
  )
  const lineNumbers = useMemo(
    () => Array.from({ length: shownLineCount }, (_, index) => index + 1).join('\n'),
    [shownLineCount]
  )
  const metrics = [styles.codeText, codeText, scaledMarkdownText(codeText, textScale)]
  const lines = (
    <MarkdownText
      selectable
      style={[metrics, styles.codeLines, wrapped && styles.codeLinesWrapped]}
    >
      {segments ? <MobileSyntaxSegments segments={segments} /> : shownCode}
    </MarkdownText>
  )
  const wrapLabel = wrapped
    ? t('components.markdownBlocks.disableLineWrap', 'Disable line wrap')
    : t('components.markdownBlocks.wrapLines', 'Wrap lines')
  return (
    <View style={styles.codeBlock}>
      <View style={styles.codeHeader}>
        <Text numberOfLines={1} style={styles.codeLanguage}>
          {language || t('components.markdownBlocks.codeLabel', 'Code')}
          {foldable ? ` · ${totalLines} 行` : ''}
        </Text>
        <View style={styles.codeActions}>
          {code ? (
            <Pressable
              style={({ pressed }) => [paddedIconButton, pressed && pressedStyle]}
              accessibilityRole="button"
              accessibilityLabel={wrapLabel}
              accessibilityState={{ selected: wrapped }}
              aria-pressed={wrapped}
              onPress={() => setWrapped(!wrapped)}
            >
              <View style={[styles.codeWrapButton, wrapped && styles.codeWrapButtonOn]}>
                <TextWrap
                  {...chatActionIcon}
                  color={wrapped ? colors.textPrimary : colors.textMuted}
                />
              </View>
            </Pressable>
          ) : null}
          {code ? (
            <MobileSourceCopyButton
              text={code}
              padded
              accessibilityLabel={t('components.markdownBlocks.copyCode', 'Copy code')}
            />
          ) : null}
        </View>
      </View>
      <View style={[styles.codeBody, wrapped && styles.codeBodyWrapped]}>
        {code && !wrapped ? (
          <Text selectable={false} aria-hidden style={[metrics, styles.codeLineNumbers]}>
            {lineNumbers}
          </Text>
        ) : null}
        {wrapped ? (
          lines
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {lines}
          </ScrollView>
        )}
      </View>
      {foldable ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.codeFoldBar, pressed && pressedStyle]}
        >
          <Text style={styles.codeFoldText}>
            {expanded
              ? t('alma.chat.collapseCode', '收起代码')
              : t('alma.chat.expandCode', '展开全部 ({{count}} 行)', { count: totalLines })}
          </Text>
          {expanded ? (
            <ChevronUp size={14} color={colors.textSecondary} strokeWidth={2} />
          ) : (
            <ChevronDown size={14} color={colors.textSecondary} strokeWidth={2} />
          )}
        </Pressable>
      ) : null}
    </View>
  )
})
