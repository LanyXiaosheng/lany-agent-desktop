import React, { useState } from 'react'
import { Rows2, Rows3 } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { toggleLanyBotDensity, useLanyPreferences } from '@/lib/lany-preferences'
import { SIDEBAR_HEADER_REVEAL_ON_HOVER_CLASS } from '@/components/sidebar/sidebar-header-reveal'
import type { HostedEntry } from '../../../../shared/bots/bot-sidebar-host-filter'
import { BotSidebarOptionsMenu } from './BotSidebarOptionsMenu'
import { BotSidebarSearchButton } from './BotSidebarSearch'

/** The Bots header's options (shown on header hover, as in Projects) and search, which stays beside New. */
export function BotSidebarHeaderTools({
  entries,
  searchOpen,
  searchButtonRef,
  onToggleSearch,
  showSearch = true
}: {
  entries: readonly HostedEntry[]
  searchOpen: boolean
  searchButtonRef: React.Ref<HTMLButtonElement>
  onToggleSearch: () => void
  showSearch?: boolean
}): React.JSX.Element {
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false)
  const { botDensity } = useLanyPreferences()
  const isCompact = botDensity === 'compact'
  return (
    <div className="flex shrink-0 items-center gap-1">
      <div
        className={cn(
          'flex shrink-0 items-center gap-0.5',
          SIDEBAR_HEADER_REVEAL_ON_HOVER_CLASS,
          optionsMenuOpen && 'can-hover:opacity-100'
        )}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost-muted"
              size="icon-xs"
              aria-label={isCompact ? '切换为标准 Bot 卡片' : '切换为紧凑 Bot 列表'}
              aria-pressed={isCompact}
              onClick={toggleLanyBotDensity}
            >
              {isCompact ? <Rows2 className="size-3.5" /> : <Rows3 className="size-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={4}>
            {isCompact ? '标准卡片密度' : '紧凑列表密度'}
          </TooltipContent>
        </Tooltip>
        <BotSidebarOptionsMenu entries={entries} onMenuOpenChange={setOptionsMenuOpen} />
      </div>
      {showSearch ? (
        <BotSidebarSearchButton
          open={searchOpen}
          buttonRef={searchButtonRef}
          onToggle={onToggleSearch}
        />
      ) : null}
    </div>
  )
}
