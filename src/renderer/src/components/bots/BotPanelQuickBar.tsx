// Integrated footer bar inside a bot's Hero card: 1-click jumps to Soul, Memory, and Connectors without extra floating boxes.
import { Brain, Plug, Sparkles } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { appStoreActions } from '@/store/actions'
import type { Bot } from '../../../../shared/bot-types'
import { useBotConnectorState } from './bot-connectors'
import { setBotSettingsPlace } from './settings-view/bot-settings-place'

const ACTION =
  'inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 px-2 text-[12px] font-medium text-muted-foreground transition-[background-color,color] duration-150 hover:bg-accent/55 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring'

export function BotPanelQuickBar({
  bot,
  readOnly = false
}: {
  bot: Bot
  readOnly?: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const connectorState = useBotConnectorState(bot)
  if (readOnly) {
    return null
  }
  const connectorCount = connectorState.catalog.filter(connectorState.added).length
  const openPage = (page: 'soul' | 'memory'): void => {
    setBotSettingsPlace('panel', { botId: bot.id, page })
    appStoreActions.setRightSidebarTab('bot-activity')
  }
  return (
    <div
      data-lany-bot-quick-bar=""
      className="grid grid-cols-3 divide-x divide-border/45 border-t border-border/55 bg-muted/20"
    >
      <button
        type="button"
        className={ACTION}
        onClick={() => openPage('soul')}
        title={t('settings.bots.soul', 'Soul')}
      >
        <Sparkles className="size-3.5 shrink-0 opacity-75" />
        <span className="truncate">{t('settings.bots.soul', 'Soul')}</span>
      </button>
      <button
        type="button"
        className={ACTION}
        onClick={() => openPage('memory')}
        title={t('settings.bots.memory', 'Memory')}
      >
        <Brain className="size-3.5 shrink-0 opacity-75" />
        <span className="truncate">{t('settings.bots.memory', 'Memory')}</span>
      </button>
      <button
        type="button"
        className={ACTION}
        onClick={() => appStoreActions.setRightSidebarTab('bot-connectors')}
        title={t('settings.bots.connectors', 'Connectors')}
      >
        <Plug className="size-3.5 shrink-0 opacity-75" />
        <span className="truncate">{t('settings.bots.connectors', 'Connectors')}</span>
        {connectorCount > 0 ? (
          <span className="shrink-0 font-mono text-[10.5px] font-semibold tabular-nums text-(--lany-cobalt,var(--foreground))">
            {connectorCount}
          </span>
        ) : null}
      </button>
    </div>
  )
}
