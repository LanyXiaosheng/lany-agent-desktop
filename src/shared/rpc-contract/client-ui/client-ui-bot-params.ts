import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

const BotSidebarFolderParam = z.object({
  id: z.string().min(1),
  name: z.string(),
  collapsed: z.boolean(),
  entryIds: z.array(z.string())
})

/** `botSidebarView` in ui.set: the Bots section's sort, filters and desktop-defined folders. */
export const BotSidebarViewParam = lazyZodSchema(() =>
  z.object({
    sortBy: z.enum(['manual', 'smart', 'recent', 'name']),
    hidePausedBots: z.boolean(),
    // Optional: a client from before it sends none.
    hideSleepingBots: z.boolean().optional(),
    hideSharedBots: z.boolean().optional(),
    hidePoppedOutBots: z.boolean().optional(),
    hideSleepingWorkers: z.boolean(),
    folders: z.array(BotSidebarFolderParam).optional()
  })
)

/** `botItemActivityMarks` in ui.set: Activity's per-item marks, in each bot's event-id space. */
export const BotItemActivityMarksParam = lazyZodSchema(() =>
  z.record(
    z.string(),
    z
      .object({
        seen: z.number().optional(),
        cleared: z.number().optional(),
        unread: z.number().optional()
      })
      .strict()
  )
)
