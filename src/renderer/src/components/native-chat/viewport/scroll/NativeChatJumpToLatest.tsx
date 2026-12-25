// Keep mounted for fading; hidden state is inert and excluded from assistive technology.
// Icon-only glass circle: a translucent blurred panel fill and the composer's hairline keep it light over busy text.
// Over a worker pill or its open card it rides 8px above them (--native-chat-worker-jump-lift);
// in a pane too short for both it steps aside while the card is open.

import { ArrowDown } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'

/** Keeps focus where the reader was typing: a pointer press never moves it here. */
function keepFocus(event: React.MouseEvent): void {
  event.preventDefault()
}

export function NativeChatJumpToLatest({
  visible,
  onJump,
  label
}: {
  visible: boolean
  onJump: () => void
  /** Jump to latest by default; names the button and its tooltip. */
  label?: string
}): React.JSX.Element {
  const t = useTranslate()
  const name = label ?? t('components.native-chat.jumpToLatest', 'Jump to latest')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={name}
          data-shown={visible}
          data-native-chat-jump-latest=""
          inert={!visible}
          aria-hidden={!visible || undefined}
          onMouseDown={keepFocus}
          onClick={onJump}
          className="absolute bottom-[max(calc(var(--spacing)*1.5),var(--native-chat-worker-jump-lift,0px))] left-1/2 flex size-7 -translate-x-1/2 items-center justify-center rounded-full border border-[var(--lany-overlay-border,var(--chat-composer-border))] bg-[var(--lany-overlay-bg,var(--popover))] text-muted-foreground shadow-[var(--lany-overlay-shadow,0_4px_12px_rgba(15,23,42,0.12))] data-[shown=true]:backdrop-blur-md motion-safe:[transition:opacity_150ms_var(--ease-out),translate_150ms_var(--ease-out),background-color_150ms_var(--ease-out),color_150ms_var(--ease-out),backdrop-filter_150ms_step-end] motion-safe:data-[shown=true]:[transition:opacity_150ms_var(--ease-out),translate_150ms_var(--ease-out),background-color_150ms_var(--ease-out),color_150ms_var(--ease-out),backdrop-filter_0ms] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [[data-worker-dock-cramped]_&]:invisible data-[shown=false]:pointer-events-none data-[shown=false]:translate-y-1 data-[shown=false]:opacity-0"
        >
          <ArrowDown className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {name}
      </TooltipContent>
    </Tooltip>
  )
}
