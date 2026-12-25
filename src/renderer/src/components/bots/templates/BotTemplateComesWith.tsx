// What a template's bot comes with, as the template page lists it: its skills, schedules made turned off,
// automations offered in its first chat, and connectors.
import { BookOpen, Clock, Info, Plug, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { BotAppBrandLogo, hasBotAppBrand } from '../apps/BotAppBrandLogo'
import { BOT_CONNECTOR_NAMES, type BotTemplate } from '../../../../../shared/bots/bot-templates'
import { botTemplatePartWords } from '../../../../../shared/bots/bot-template-text'

export function BotTemplateComesWithHeading(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="mb-2 flex items-center gap-1 text-[11.5px] font-medium tracking-[0.01em] text-muted-foreground">
      <h3>{t('bots.templates.comesWith', 'Comes with')}</h3>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t('bots.templates.comesWithHelp', 'About template schedules and setup')}
          >
            <Info className="size-3.5" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={4} className="max-w-xs">
          {t(
            'bots.templates.comesWithNote',
            'Schedules start turned off. Automations and connectors are set up in its first chat, once you pick the repo or channel.'
          )}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

function Row({
  icon,
  title,
  line,
  state,
  mono
}: {
  icon: React.ReactNode
  title: string
  line?: string | null
  state?: React.ReactNode
  mono?: boolean
}): React.JSX.Element {
  return (
    <li className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-x-2.5 border-b border-border/50 py-2.5 last:border-b-0">
      <span
        className="mt-0.5 flex size-5 items-center justify-center text-muted-foreground"
        aria-hidden
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span
          className={cn(
            'block text-[13px] font-medium leading-5 text-foreground',
            mono && 'font-mono text-xs font-normal'
          )}
        >
          {title}
        </span>
        {line ? (
          <span className="mt-0.5 block text-[12px] leading-[1.45] text-muted-foreground">
            {line}
          </span>
        ) : null}
      </span>
      {state ? <span className="mt-0.5 shrink-0">{state}</span> : null}
    </li>
  )
}

export function BotTemplateComesWith({ template }: { template: BotTemplate }): React.JSX.Element {
  const t = useTranslate()
  const muted = (text: string) => (
    <span className="inline-flex rounded-full bg-[var(--lany-surface-subtle,var(--muted))] px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      {text}
    </span>
  )
  const words = botTemplatePartWords(template, t)
  return (
    <ul>
      {words.skills.map(({ skill, name, line }) => (
        <Row
          key={skill}
          // The folder name reads as code; a translated name reads as words.
          mono={name === skill}
          icon={<BookOpen className="size-3.5" />}
          title={name}
          line={line}
        />
      ))}
      {words.schedules.map((schedule) => (
        <Row
          key={schedule.id}
          icon={<Clock className="size-3.5" />}
          title={schedule.when}
          line={schedule.what}
          state={muted(t('bots.templates.stateOff', 'Off'))}
        />
      ))}
      {words.events.map((event) => (
        <Row
          key={event.id}
          icon={<Zap className="size-3.5" />}
          title={event.trigger}
          line={event.action}
          state={muted(t('bots.templates.stateFirstChat', 'First chat'))}
        />
      ))}
      {template.connectors.map((kind) => (
        <Row
          key={kind}
          icon={
            hasBotAppBrand(kind) ? (
              <BotAppBrandLogo app={{ id: kind }} size="xs" />
            ) : (
              <Plug className="size-3.5" />
            )
          }
          title={BOT_CONNECTOR_NAMES[kind]}
          // A new bot has no connectors yet: each is the one to act on, so it isn't muted.
          state={
            <span className="inline-flex rounded-full border border-border/75 bg-background px-2 py-0.5 text-[11px] font-medium text-foreground">
              {t('bots.templates.stateNotConnected', 'Not connected')}
            </span>
          }
        />
      ))}
    </ul>
  )
}
