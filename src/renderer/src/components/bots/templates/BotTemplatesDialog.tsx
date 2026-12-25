// Bot templates: a large dialog over the app with the Setup guide's frame. One list in category order
// (search, category chips, sticky headings) beside the selected template's detail; when the dialog is
// narrow the detail opens in place of the list. Use opens New bot over it, prefilled: nothing is made
// before its Create.
import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  CodeXml,
  FileText,
  LayoutGrid,
  Link2,
  MessagesSquare,
  Plus,
  Rocket,
  Search,
  UserRoundCheck,
  Wrench,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { bindHorizontalWheelScroll } from '@/lib/horizontal-wheel-scroll'
import { useTranslate } from '@/i18n/use-translate'
import { useBots } from '@/lib/bot-catalog'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { NewBotDialog } from '../NewBotDialog'
import { openBotShareLink } from '../sharing/bot-share-receive-open'
import { templateProposal } from '../../../../../shared/bots/bot-proposal'
import {
  BOT_TEMPLATE_CATEGORIES,
  type BotTemplate,
  type BotTemplateCategory
} from '../../../../../shared/bots/bot-templates'
import { botTemplateGroups, botTemplateMatches } from '../../../../../shared/bots/bot-template-view'
import { botTemplateBotName, botTemplateText } from '../../../../../shared/bots/bot-template-text'
import { BotTemplateDetail } from './BotTemplateDetail'
import { BotTemplateRow } from './BotTemplateRow'
import { botTemplateCategoryLabel } from './bot-template-labels'
import { BotTemplatesEmpty } from './BotTemplatesEmpty'
import { appStoreActions } from '@/store/actions'

// Below this dialog width the detail column folds away (the @max-[56rem] classes, 896px) and a row opens
// the detail in place of the list.
const DETAIL_COLUMN_MIN_WIDTH = 896

const CATEGORY_ICONS = {
  coding: CodeXml,
  releases: Rocket,
  support: MessagesSquare,
  planning: FileText,
  ops: Wrench,
  personal: UserRoundCheck
}

/** Mounted only while `activeModal` is 'bot-templates', so search, scroll and the in-place detail start fresh. */
export default function BotTemplatesDialog(): React.JSX.Element {
  const closeModal = appStoreActions.closeModal
  return (
    <Dialog open onOpenChange={(next) => (next ? null : closeModal())}>
      <BotTemplatesDialogContent onClose={closeModal} />
    </Dialog>
  )
}

type Creating = { template: BotTemplate | null; purpose?: string }

function BotTemplatesDialogContent({ onClose }: { onClose: () => void }): React.JSX.Element {
  const t = useTranslate()
  const asked = useAppStoreKey('modalData', (modalData) =>
    typeof modalData.templateId === 'string' ? modalData.templateId : null
  )
  const lastSelected = useAppStoreKey('botTemplateSelected')
  const remember = appStoreActions.selectBotTemplate
  const botNames = useBots().map((bot) => bot.name)
  const [picked, setPicked] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<BotTemplateCategory | null>(null)
  const [inPlace, setInPlace] = useState(false)
  const [creating, setCreating] = useState<Creating | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const rows = useRef(new Map<string, HTMLDivElement>())
  const invoker = useRef<HTMLElement | null>(null)

  const label = (category: BotTemplateCategory) => botTemplateCategoryLabel(category, t)
  const groups = botTemplateGroups(
    (template) =>
      (!category || template.category === category) &&
      botTemplateMatches(template, query, label, (english) => botTemplateText(english, t))
  )
  const shown = groups.flatMap((group) => group.templates)
  const selectedId = picked ?? asked ?? lastSelected
  const selected = shown.find((template) => template.id === selectedId) ?? shown[0] ?? null

  const pick = (template: BotTemplate): void => {
    setPicked(template.id)
    remember(template.id)
  }
  const select = (template: BotTemplate): void => {
    pick(template)
    rows.current.get(template.id)?.scrollIntoView({ block: 'nearest' })
  }
  // Focus goes back to what opened New bot: the row, a Use button, Blank bot or the search, all still shown.
  const openNewBot = (next: Creating): void => {
    invoker.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setCreating(next)
  }
  const startFrom = (template: BotTemplate): void => openNewBot({ template })
  const narrow = (): boolean => (contentRef.current?.clientWidth ?? 0) < DETAIL_COLUMN_MIN_WIDTH

  // Grown back past the fold, the detail column shows again; narrowing later starts from the list.
  useEffect(() => {
    const content = contentRef.current
    if (!inPlace || !content) {
      return
    }
    const observer = new ResizeObserver(() => {
      if (content.clientWidth >= DETAIL_COLUMN_MIN_WIDTH) {
        setInPlace(false)
      }
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [inPlace])

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (inPlace && narrow()) {
      return
    }
    const typing = event.target === searchRef.current
    if (event.key === '/' && !typing) {
      event.preventDefault()
      searchRef.current?.focus()
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && selected) {
      event.preventDefault()
      const at = shown.indexOf(selected) + (event.key === 'ArrowDown' ? 1 : -1)
      const next = shown[Math.max(0, Math.min(shown.length - 1, at))]
      if (next) {
        select(next)
        if (!typing) {
          rows.current.get(next.id)?.focus()
        }
      }
    } else if (event.key === 'Enter' && selected && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault()
      startFrom(selected)
    }
  }

  return (
    <>
      <DialogContent
        ref={contentRef}
        surface="opaque-panel"
        showCloseButton={false}
        aria-describedby={undefined}
        data-lany-bot-templates-dialog="true"
        className="@container grid h-[min(760px,calc(100vh-2.5rem))] w-[min(1040px,calc(100vw-2.5rem))] max-w-none grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-[16px] border-border/80 bg-background p-0 shadow-2xl sm:max-w-none"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          searchRef.current?.focus()
          // Opened on a template (Cmd+J, or the last one shown): bring its row into view.
          if (selected) {
            rows.current.get(selected.id)?.scrollIntoView({ block: 'center' })
          }
        }}
        onEscapeKeyDown={(event) => {
          // A typed search clears first; the next Esc closes.
          if (query) {
            event.preventDefault()
            setQuery('')
          }
        }}
        onKeyDown={onKeyDown}
      >
        <div className="flex h-13 items-center gap-2 border-b border-border/75 bg-background pr-3.5 pl-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <DialogTitle className="truncate text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {t('bots.templates.title', 'Bot templates')}
            </DialogTitle>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--lany-surface-subtle,var(--muted))] px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {shown.length}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 rounded-[8px] px-2.5 text-[12.5px] font-medium text-muted-foreground hover:text-foreground"
            onClick={() => {
              onClose()
              openBotShareLink(null)
            }}
          >
            <Link2 className="size-3.5" />
            {t('bots.templates.fromLink', 'From a link')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 rounded-[8px] border-border/85 bg-background px-2.5 text-[12.5px] font-medium shadow-none hover:bg-accent"
            onClick={() => openNewBot({ template: null })}
          >
            <Plus className="size-3.5" />
            {t('bots.templates.blank', 'Blank bot')}
          </Button>
          <div className="mx-1 h-4 w-px bg-border/60" aria-hidden />
          <Tooltip>
            <TooltipTrigger asChild>
              <DialogClose asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="size-8 rounded-[8px] text-muted-foreground hover:text-foreground"
                  aria-label={t('bots.templates.close', 'Close')}
                >
                  <X className="size-4" />
                </Button>
              </DialogClose>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t('bots.templates.closeTooltip', 'Close · Esc')}
            </TooltipContent>
          </Tooltip>
        </div>
        <div className="flex min-h-0">
          {/* Narrow toggles sit on wrappers without a display class, so the two never compete. */}
          <div
            className={cn(
              'min-w-0 flex-1 bg-[var(--lany-rail,var(--muted)/0.35)]',
              inPlace && '@max-[56rem]:hidden'
            )}
          >
            <div className="flex h-full flex-col">
              <div className="shrink-0 border-b border-border/55 px-5 pt-4 pb-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground/80" />
                  <Input
                    ref={searchRef}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('bots.templates.search', 'Search templates')}
                    aria-label={t('bots.templates.search', 'Search templates')}
                    inset="leadingIcon"
                    className="h-9 rounded-[10px] border-border/70 bg-background/90 pl-8.5 text-[13px] shadow-none placeholder:text-muted-foreground/75 focus-visible:border-[var(--lany-cobalt,var(--ring))] focus-visible:bg-background focus-visible:ring-[3px] focus-visible:ring-[var(--lany-cobalt-soft,var(--ring)/0.2)]"
                  />
                </div>
                <div
                  ref={bindHorizontalWheelScroll}
                  className="-mx-1 mt-2.5 overflow-x-auto px-1 py-0.5 hover-scrollbar-x"
                >
                  <ToggleGroup
                    type="single"
                    orientation="horizontal"
                    variant="chip"
                    size="xs"
                    spacing={1}
                    value={category ?? 'all'}
                    aria-label={t('bots.templates.filterCategory', 'Filter by category')}
                    className="w-max gap-1"
                    onValueChange={(value) => {
                      setCategory(
                        BOT_TEMPLATE_CATEGORIES.find((option) => option === value) ?? null
                      )
                      listRef.current?.scrollTo({ top: 0 })
                    }}
                  >
                    <ToggleGroupItem
                      value="all"
                      className="h-7 rounded-full border-0 bg-transparent px-2.5 text-[12px] font-medium text-muted-foreground shadow-none transition-colors hover:bg-background/70 hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(15_23_42/0.07),inset_0_0_0_1px_var(--border)]"
                    >
                      <LayoutGrid className="size-3" aria-hidden />
                      {t('bots.templates.allCategories', 'All')}
                    </ToggleGroupItem>
                    {BOT_TEMPLATE_CATEGORIES.map((option) => {
                      const Icon = CATEGORY_ICONS[option]
                      return (
                        <ToggleGroupItem
                          key={option}
                          value={option}
                          className="h-7 rounded-full border-0 bg-transparent px-2.5 text-[12px] font-medium text-muted-foreground shadow-none transition-colors hover:bg-background/70 hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(15_23_42/0.07),inset_0_0_0_1px_var(--border)]"
                        >
                          <Icon className="size-3" aria-hidden />
                          {label(option)}
                        </ToggleGroupItem>
                      )
                    })}
                  </ToggleGroup>
                </div>
              </div>
              <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek">
                {shown.length === 0 ? (
                  <BotTemplatesEmpty
                    query={query}
                    onClear={() => {
                      setQuery('')
                      searchRef.current?.focus()
                    }}
                    onBlank={() => openNewBot({ template: null, purpose: query.trim() })}
                  />
                ) : (
                  <div
                    role="listbox"
                    aria-label={t('bots.templates.title', 'Bot templates')}
                    className="space-y-4 px-5 pt-2 pb-8"
                  >
                    {groups.map((group) => {
                      const Icon = CATEGORY_ICONS[group.category]
                      return (
                        <section
                          key={group.category}
                          role="group"
                          aria-label={label(group.category)}
                          className="space-y-1"
                        >
                          <h2 className="sticky top-0 z-[5] -mx-1 flex items-center gap-1.5 bg-[color-mix(in_srgb,var(--lany-rail,var(--background))_92%,transparent)] px-1 py-2 text-[11.5px] font-medium tracking-[0.01em] text-muted-foreground backdrop-blur-sm">
                            <Icon className="size-3 shrink-0 opacity-80" aria-hidden />
                            {label(group.category)}
                          </h2>
                          {group.templates.map((template) => (
                            <BotTemplateRow
                              key={template.id}
                              template={template}
                              current={template.id === selected?.id}
                              rowRef={(element) => {
                                if (element) {
                                  rows.current.set(template.id, element)
                                } else {
                                  rows.current.delete(template.id)
                                }
                              }}
                              onSelect={() => {
                                pick(template)
                                if (narrow()) {
                                  setInPlace(true)
                                }
                              }}
                              onUse={() => startFrom(template)}
                            />
                          ))}
                        </section>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
          {selected && inPlace ? (
            <div className="min-w-0 flex-1 bg-background @min-[56rem]:hidden">
              <div className="flex h-full flex-col">
                <div className="shrink-0 px-4 pt-3">
                  <Button variant="ghost" size="xs" onClick={() => setInPlace(false)}>
                    <ChevronLeft />
                    {t('bots.templates.allTemplates', 'All templates')}
                  </Button>
                </div>
                <BotTemplateDetail
                  key={selected.id}
                  template={selected}
                  onUse={() => startFrom(selected)}
                />
              </div>
            </div>
          ) : null}
          {selected ? (
            <aside className="w-[40%] min-w-[360px] max-w-[432px] shrink-0 border-l border-border/75 bg-background @max-[56rem]:hidden">
              <div className="flex h-full flex-col">
                <BotTemplateDetail
                  key={selected.id}
                  template={selected}
                  onUse={() => startFrom(selected)}
                />
              </div>
            </aside>
          ) : null}
        </div>
      </DialogContent>
      {/* A sibling, not a child, so its keys and Esc never reach the templates list under it. */}
      {creating ? (
        <NewBotDialog
          open
          onOpenChange={(next) => (next ? null : setCreating(null))}
          proposal={
            creating.template
              ? templateProposal(creating.template, {
                  name: botTemplateBotName(creating.template, botNames, t)
                })
              : undefined
          }
          initialPurpose={creating.purpose}
          returnFocusTo={invoker}
          // New bot has opened the bot's page by now.
          onCreated={onClose}
        />
      ) : null}
    </>
  )
}
