import { useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type BotRef, useStableBotRef } from '@/lib/bot-hosts'
import { useTranslate } from '@/i18n/use-translate'
import {
  editBotMemory,
  forgetBotMemory,
  readBotMemoryHistory,
  undoBotMemoryChange
} from '@/lib/bot-catalog'
import { parseBotMemoryFacts } from '../../../../../shared/bot-memory-lines'
import { BotMemoryHistory } from './BotMemoryHistory'
import { type BotMemoryEdits, BotMemoryList } from './BotMemoryList'
import type { BotHomeFile } from './use-bot-home-file'

/** A bot's memory in Settings: what it knows, and every change to it with Undo. */
export function BotMemoryPanel({
  bot: listed,
  file,
  defaultTab = 'facts',
  onOpenAsFile,
  children
}: {
  bot: BotRef
  file: Pick<BotHomeFile, 'refresh'> & { disk: string }
  defaultTab?: 'facts' | 'history'
  onOpenAsFile?: () => void
  /** After the facts, on What it knows: the topic files. */
  children?: React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  const bot = useStableBotRef(listed)
  const factCount = useMemo(() => parseBotMemoryFacts(file.disk).length, [file.disk])
  const edits = useMemo<BotMemoryEdits>(
    () => ({
      add: async (text) => {
        const { alreadyInMemory } = await editBotMemory(bot, text)
        if (alreadyInMemory) {
          toast.info(t('settings.bots.memoryAlreadySaved', 'That fact is already in memory.'))
        }
      },
      reword: async (fact, text) => {
        await editBotMemory(bot, text, fact)
      },
      forget: (fact) => forgetBotMemory(bot, fact)
    }),
    [bot, t]
  )
  const load = useCallback(() => readBotMemoryHistory(bot), [bot])
  const undo = useCallback((id: string) => undoBotMemoryChange(bot, id), [bot])
  const triggerClass =
    'rounded-[6.5px] text-[12.5px] font-medium data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-[0_1px_2px_rgb(15_23_42/0.06),0_0_0_0.5px_var(--border)] dark:data-[state=active]:bg-card'
  return (
    <Tabs defaultValue={defaultTab}>
      <TabsList
        size="sm"
        className="h-8 w-full rounded-[9px] border border-border/55 bg-[var(--lany-surface-subtle,var(--muted))] p-[3px]"
      >
        <TabsTrigger value="facts" className={triggerClass}>
          {t('settings.bots.memoryTabs.facts', 'What it knows')}
          {factCount > 0 ? (
            <span className="ml-1.5 rounded-full bg-foreground/[0.06] px-1.5 py-0 font-mono text-[10.5px] font-medium text-muted-foreground tabular-nums">
              {factCount}
            </span>
          ) : null}
        </TabsTrigger>
        <TabsTrigger value="history" className={triggerClass}>
          {t('settings.bots.memoryTabs.history', 'History')}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="facts" className="mt-2.5">
        <div className="flex flex-col gap-3.5">
          <BotMemoryList file={file} edits={edits} onOpenAsFile={onOpenAsFile} />
          {children}
        </div>
      </TabsContent>
      <TabsContent value="history" className="mt-2.5">
        <BotMemoryHistory load={load} undo={undo} version={file.disk} onChanged={file.refresh} />
      </TabsContent>
    </Tabs>
  )
}
