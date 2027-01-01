import { botCodedText } from '../../../src/shared/bots/bot-failure-copy'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { ArrowUpRight, X } from 'lucide-react-native'
import {
  suggestionLinkLabel,
  type BotUpNext,
  type Suggestion
} from '../../../src/shared/bots/bot-look-around'
import { ListGroup, SectionHeader } from '../components/list/ListGroup'
import { SwipeRowActions } from '../components/list/SwipeRowActions'
import { intlLocaleFor } from '../i18n/ui-intl-locale'
import { useMobileTranslation, useMobileUiLocale } from '../i18n/use-mobile-translation'
import { openExternalLink } from '../platform/external-links/external-link'
import { SettingsNote } from '../settings/settings-screen-frame'
import { pressedStyle, radii, spacing } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { useMobileColors } from '../theme/use-mobile-color-scheme'
import { lookedText } from './bot-up-next-copy'
import { MobileConnectorSourceIcon } from './MobileConnectorSourceIcon'

export type UpNextActions = {
  /** Null while no chat shows to put the request in. */
  start: ((suggestionId: string) => void) | null
  dismiss: (suggestionId: string) => void
  /** Off while one runs or the host is offline. */
  busy: boolean
  /** The suggestion whose Start is on its way to the host. */
  starting?: string | null
  /** Dismissed here, before the host's next read drops them. */
  dismissed?: readonly string[]
}

/**
 * Full-width editorial flow row for Bot Suggestions (eliminates empty 36dp left indents
 * and right-column link truncation so Chinese titles and rationales read cleanly).
 */
function UpNextRow({ item, actions }: { item: Suggestion; actions: UpNextActions }) {
  const t = useMobileTranslation()
  const colors = useMobileColors()
  const styles = useThemedStyles(upNextStylesSheet)
  const { link, source } = item
  const start = actions.start
  const linkLabel = link ? suggestionLinkLabel(link) : null
  const dismissLabel = t('bots.upNext.dismissTitle', 'Dismiss {{title}}', { title: item.title })
  const openLabel = linkLabel
    ? t('bots.upNext.openSource', 'Open {{source}}', { source: linkLabel })
    : null
  const hasSourcePill = Boolean(source || (link && linkLabel))

  return (
    <SwipeRowActions
      enabled={!actions.busy}
      trailing={{
        label: t('bots.upNext.dismiss', 'Dismiss'),
        accessibilityLabel: dismissLabel,
        icon: X,
        background: colors.statusRed,
        foreground: colors.onStatusRed,
        onPress: () => actions.dismiss(item.id)
      }}
    >
      {(guardPress, guardDragRelease) => (
        <Pressable
          disabled={actions.busy || !start}
          onPress={start ? guardPress(() => start(item.id)) : undefined}
          accessible
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${item.why}${linkLabel ? `, ${linkLabel}` : ''}`}
          accessibilityActions={[
            { name: 'dismiss', label: dismissLabel },
            ...(openLabel ? [{ name: 'openSource', label: openLabel }] : [])
          ]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'dismiss') {
              actions.dismiss(item.id)
            } else if (event.nativeEvent.actionName === 'openSource' && link) {
              openExternalLink(link)
            }
          }}
          style={({ pressed }) => [
            styles.row,
            actions.busy && styles.rowBusy,
            pressed && start && !actions.busy && pressedStyle
          ]}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            {actions.starting === item.id ? (
              <ActivityIndicator size="small" color={colors.textMuted} />
            ) : null}
          </View>

          {item.why ? (
            <Text style={styles.why} numberOfLines={2}>
              {item.why}
            </Text>
          ) : null}

          {hasSourcePill ? (
            <View style={styles.metaRow}>
              {link && linkLabel ? (
                <Pressable
                  hitSlop={6}
                  onPress={guardDragRelease(() => openExternalLink(link))}
                  accessibilityRole="link"
                  accessibilityLabel={openLabel ?? undefined}
                  style={({ pressed }) => [styles.sourcePill, pressed && pressedStyle]}
                >
                  {source ? <MobileConnectorSourceIcon source={source} /> : null}
                  <Text style={styles.sourceText} numberOfLines={1}>
                    {linkLabel}
                  </Text>
                  <ArrowUpRight size={12} color={colors.textMuted} strokeWidth={1.7} />
                </Pressable>
              ) : source ? (
                <View style={styles.sourcePill}>
                  <MobileConnectorSourceIcon source={source} />
                </View>
              ) : null}
            </View>
          ) : null}
        </Pressable>
      )}
    </SwipeRowActions>
  )
}

/** The desktop's Up next, above the bot's Activity: what its last look suggests. A tap starts one in
 *  chat; a left swipe dismisses it. */
export function MobileBotUpNext({
  botName,
  upNext,
  actions
}: {
  botName: string
  upNext: BotUpNext
  actions: UpNextActions
}) {
  const t = useMobileTranslation()
  const intlLocale = intlLocaleFor(useMobileUiLocale())
  const { state } = upNext
  const items = upNext.items.filter((item) => !actions.dismissed?.includes(item.id))
  return (
    <View>
      <SectionHeader
        title={t('bots.upNext.title', 'Suggestions')}
        trailing={
          state.running
            ? t('bots.upNext.looking', 'Looking around…')
            : state.lastLookedAt
              ? lookedText(state.lastLookedAt, t, intlLocale)
              : ''
        }
      />
      {items.length > 0 ? (
        <ListGroup separatorInset={spacing.lg}>
          {items.map((item) => (
            <UpNextRow key={item.id} item={item} actions={actions} />
          ))}
        </ListGroup>
      ) : state.running ? null : (
        <SettingsNote>
          {state.lastLookedAt
            ? t('bots.upNext.empty', 'No suggestions from the last look.')
            : t(
                'bots.upNext.notYet',
                '{{name}} hasn’t looked around yet. Look now in Settings, or it looks on its own a few times a day.',
                { name: botName }
              )}
        </SettingsNote>
      )}
      {state.error && !state.running ? (
        <SettingsNote>{botCodedText(state.error, state.failure, t)}</SettingsNote>
      ) : null}
    </View>
  )
}

const upNextStylesSheet = themedStyleSheet((colors) => ({
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    gap: 5
  },
  rowBusy: {
    opacity: 0.6
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.textPrimary
  },
  why: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.textSecondary
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgRaised
  },
  sourceText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textSecondary,
    flexShrink: 1
  }
}))
