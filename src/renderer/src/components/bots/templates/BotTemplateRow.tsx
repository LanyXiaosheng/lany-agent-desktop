import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { BotTemplate } from '../../../../../shared/bots/bot-templates'
import { botTemplateWord } from '../../../../../shared/bots/bot-template-text'
import { BotTemplateNeedsSetupBadge } from './BotTemplateDetail'
import { BotTemplateMascot } from './BotTemplateMascot'

export function BotTemplateRow({
  template,
  current,
  onSelect,
  onUse,
  rowRef
}: {
  template: BotTemplate
  current: boolean
  onSelect: () => void
  onUse: () => void
  rowRef?: (element: HTMLDivElement | null) => void
}): React.JSX.Element {
  const t = useTranslate()
  const name = botTemplateWord(template, 'name', t)
  return (
    <div
      ref={rowRef}
      role="option"
      aria-selected={current}
      data-current={current}
      tabIndex={-1}
      onClick={onSelect}
      onDoubleClick={onUse}
      className={cn(
        'group flex cursor-pointer items-center gap-3.5 rounded-[11px] px-3 py-2.5 outline-none transition-[background-color,box-shadow] duration-150 hover:bg-background/70 focus-visible:ring-2 focus-visible:ring-ring',
        current &&
          'bg-background shadow-[0_1px_3px_rgb(15_23_42/0.06),inset_0_0_0_1px_var(--border)] hover:bg-background'
      )}
    >
      <BotTemplateMascot template={template} className="size-9 shrink-0" />
      <div className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[13.5px] font-medium leading-5 text-foreground">
            {name}
          </span>
          {template.needsSetup ? <BotTemplateNeedsSetupBadge /> : null}
        </span>
        <p className="mt-0.5 truncate text-[12px] leading-[1.45] text-muted-foreground">
          {botTemplateWord(template, 'line', t)}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="xs"
        tabIndex={current ? 0 : -1}
        aria-label={t('bots.templates.useNamed', 'Use {{name}}', { name })}
        className={cn(
          'h-7 rounded-[7px] border-border/80 bg-background px-2.5 text-[12px] font-medium shadow-none transition-opacity duration-150 hover:bg-accent',
          current
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
        )}
        onClick={(event) => {
          event.stopPropagation()
          onUse()
        }}
      >
        {t('bots.templates.use', 'Use')}
      </Button>
    </div>
  )
}
