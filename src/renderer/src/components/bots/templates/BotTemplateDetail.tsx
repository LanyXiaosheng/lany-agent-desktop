// A template's detail: what it is, what its bot posts, what it does first, and what it comes with. Its
// header (picture, name, line, Use template…) stays pinned; the rest scrolls under it.
import { useState } from 'react'
import { ArrowRight, BadgeCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { BotTemplate } from '../../../../../shared/bots/bot-templates'
import { botTemplateWord } from '../../../../../shared/bots/bot-template-text'
import { BotTemplateComesWith, BotTemplateComesWithHeading } from './BotTemplateComesWith'
import { BotTemplateMascot } from './BotTemplateMascot'
import { botTemplateCategoryLabel } from './bot-template-labels'

const SECTION_TITLE = 'mb-2 text-[11.5px] font-medium tracking-[0.01em] text-muted-foreground'

export function BotTemplateNeedsSetupBadge(): React.JSX.Element {
  const t = useTranslate()
  return <Badge variant="referenceLabel">{t('bots.templates.needsSetup', 'Needs setup')}</Badge>
}

export function BotTemplateDetail({
  template,
  onUse
}: {
  template: BotTemplate
  onUse: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [scrolled, setScrolled] = useState(false)
  const name = botTemplateWord(template, 'name', t)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={cn(
          'flex shrink-0 flex-col gap-4 border-b border-transparent px-6 pt-6 pb-5 transition-colors duration-150',
          scrolled && 'border-border/75'
        )}
      >
        <div className="flex items-center gap-3.5">
          <BotTemplateMascot template={template} className="size-13 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em] text-foreground">
              <span className="truncate">{name}</span>
              {template.needsSetup ? <BotTemplateNeedsSetupBadge /> : null}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-muted-foreground">
              <span>{botTemplateCategoryLabel(template.category, t)}</span>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true">·</span>
                {t('bots.templates.publisher', 'by Lany Agent')}
                <BadgeCheck
                  className="size-3.5 shrink-0 text-[var(--lany-cobalt,var(--callout-note))]"
                  role="img"
                  aria-label={t('bots.templates.official', 'Official Lany Agent template')}
                />
              </span>
            </p>
          </div>
        </div>
        <p className="text-[13.5px] leading-[1.55] text-muted-foreground">
          {botTemplateWord(template, 'line', t)}
        </p>
        <div className="pt-0.5">
          <Button
            type="button"
            onClick={onUse}
            className="h-9 rounded-[var(--lany-control-radius,9px)] bg-[var(--lany-cta-bg,var(--lany-cobalt,#2563eb))] px-4 text-[13px] font-medium text-[var(--lany-cta-fg,#ffffff)] shadow-[var(--lany-cta-shadow,0_1px_2px_rgb(37_99_235/0.24))] transition-[background-color,transform] duration-150 hover:bg-[var(--lany-cta-bg-hover)] active:scale-[0.985]"
          >
            {t('bots.templates.useTemplate', 'Use template…')}
            <ArrowRight className="size-3.5" aria-hidden />
          </Button>
        </div>
      </div>
      <div
        role="region"
        aria-label={t('bots.templates.aboutTemplate', 'About {{name}}', { name })}
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-7 scrollbar-sleek"
      >
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            <BotTemplateMascot template={template} className="size-4.5 shrink-0" />
            <span className="font-medium text-foreground">{name}</span>
            <span>{t('bots.templates.inItsChat', 'in its chat')}</span>
          </p>
          <div className="space-y-1.5">
            {(['example1', 'example2'] as const).map((field) => (
              <p
                key={field}
                className="rounded-[14px] rounded-tl-[4px] bg-[var(--lany-surface-subtle,var(--muted))] px-3.5 py-2.5 text-[13px] leading-[1.55] text-foreground"
              >
                {botTemplateWord(template, field, t)}
              </p>
            ))}
          </div>
        </div>
        <section className="border-t border-border/55 pt-4">
          <h3 className={SECTION_TITLE}>{t('bots.templates.firstChat', 'What it does first')}</h3>
          <p className="text-[13px] leading-[1.6] text-foreground/90">
            {botTemplateWord(template, 'firstChat', t)}
          </p>
        </section>
        {template.needsSetup ? (
          <section className="rounded-[12px] bg-[var(--lany-surface-subtle,var(--muted))] px-3.5 py-3">
            <h3 className={SECTION_TITLE}>{t('bots.templates.needsSetup', 'Needs setup')}</h3>
            <p className="text-[13px] leading-[1.55] text-foreground/90">
              {botTemplateWord(template, 'needsSetup', t)}
            </p>
          </section>
        ) : null}
        <section className="border-t border-border/55 pt-4">
          <BotTemplateComesWithHeading />
          <BotTemplateComesWith template={template} />
        </section>
      </div>
    </div>
  )
}
