import React from 'react'
import { Bot, FolderKanban } from 'lucide-react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useCombinedRefs } from '@dnd-kit/utilities'
import { cn } from '@/lib/class-names'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useLanyPreferences } from '@/lib/lany-preferences'
import { animateSidebarSectionFold, SidebarSectionFoldChevron } from './sidebar-section-fold'

export type SidebarSectionFold = {
  collapsed: boolean
  /** Spoken action, e.g. "Collapse Projects". */
  label: string
  /** Hover text when the spoken label carries more than the action; defaults to `label`. */
  tooltip?: string
  onToggle: () => void
  /** Nothing to fold yet: the button stays inert and the arrow is hidden. */
  disabled?: boolean
}

type SidebarSectionHeaderProps = {
  title: string
  /** Names the section for tests and tours, e.g. `projects`. */
  sectionId: string
  /** The section's controls on the right; null leaves the row to the title and its summary. */
  actions: React.ReactNode
  /** Makes the title area a fold button; Bots and Projects share it. */
  fold?: SidebarSectionFold
  /** Shown after the title, e.g. a count or folded preview. */
  summary?: React.ReactNode
  /** A control right after the title; positioned so it stays clickable over the fold button. */
  titleAccessory?: React.ReactNode
  tourTarget?: string
  reorderable?: boolean
  /** Omit top margin when sitting directly under a popped-out window toolbar. */
  flushTop?: boolean
}

/** A top-level sidebar section's header row: its title on the left, its controls on the right. */
export function SidebarSectionHeader({
  title,
  sectionId,
  actions,
  fold,
  summary,
  titleAccessory,
  tourTarget,
  reorderable = false,
  flushTop = false
}: SidebarSectionHeaderProps): React.JSX.Element {
  const { setNodeRef, setActivatorNodeRef, listeners, isDragging } = useDraggable({
    id: sectionId,
    disabled: !reorderable
  })
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: sectionId,
    disabled: !reorderable
  })
  const headerRef = useCombinedRefs(setNodeRef, setDropRef)
  const { cleanMode } = useLanyPreferences()
  const showChevron = fold !== undefined && !fold.disabled
  const projectHeader = sectionId === 'projects' || sectionId === 'workspaces'
  const leadingIcon =
    cleanMode && sectionId === 'bots' ? (
      <Bot
        className="pointer-events-none mr-1.5 size-[15px] shrink-0 text-worktree-sidebar-foreground"
        strokeWidth={1.7}
      />
    ) : cleanMode && projectHeader ? (
      <FolderKanban
        className="pointer-events-none mr-1.5 size-[15px] shrink-0 text-worktree-sidebar-foreground"
        strokeWidth={1.7}
      />
    ) : null
  return (
    <div
      ref={headerRef}
      data-sidebar-section-header={fold ? sectionId : undefined}
      data-collapsed={fold?.collapsed ? 'true' : undefined}
      data-sidebar-title-overlay={projectHeader && !fold?.collapsed ? '' : undefined}
      className={cn(
        'group/sidebar-header flex h-8 min-w-0 shrink-0 items-center justify-between px-2',
        projectHeader ? 'gap-0.5 overflow-x-clip' : 'gap-1.5',
        !flushTop && (leadingIcon ? 'mt-0.5' : 'mt-2'),
        isDragging && 'pointer-events-none opacity-0',
        isOver &&
          !isDragging &&
          'rounded-md outline-1 outline-offset-1 outline-worktree-sidebar-ring'
      )}
    >
      <div
        className={cn(
          'flex min-w-0 items-center',
          leadingIcon ? 'gap-1 pl-2' : !projectHeader && 'gap-1',
          // The fold button spans the free header width; group/section-header lets summaries react to it.
          fold && 'group/section-header relative h-full flex-1'
        )}
        data-sidebar-section={fold ? sectionId : undefined}
        data-contextual-tour-target={tourTarget}
      >
        {fold ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                ref={setActivatorNodeRef}
                {...listeners}
                type="button"
                className={cn(
                  'peer absolute inset-0 enabled:cursor-pointer focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                  leadingIcon
                    ? 'rounded-lg transition-colors hover:bg-worktree-sidebar-foreground/[0.05]'
                    : 'rounded-md'
                )}
                aria-label={fold.label}
                aria-expanded={!fold.collapsed}
                disabled={fold.disabled}
                data-sidebar-section-fold={sectionId}
                onClick={(event) => {
                  animateSidebarSectionFold(event.currentTarget, fold.onToggle)
                  // A clicked header must not keep focus once the pointer leaves.
                  if (event.detail > 0) {
                    event.currentTarget.blur()
                  }
                }}
              />
            </TooltipTrigger>
            <TooltipContent side="bottom" align="start" sideOffset={6}>
              {fold.tooltip ?? fold.label}
            </TooltipContent>
          </Tooltip>
        ) : null}
        {leadingIcon}
        <span
          className={cn(
            leadingIcon
              ? 'shrink-0 whitespace-nowrap select-none text-[13px] font-medium tracking-tight text-worktree-sidebar-foreground'
              : 'min-w-0 truncate select-none pl-2 text-xs font-semibold text-muted-foreground/80',
            !leadingIcon && !projectHeader && 'pr-0.5',
            fold && 'pointer-events-none'
          )}
          data-sidebar-section-title={sectionId}
          data-lany-section-with-icon={leadingIcon ? 'true' : undefined}
          title={projectHeader && !fold ? title : undefined}
        >
          {title}
        </span>
        {showChevron ? (
          <SidebarSectionFoldChevron
            collapsed={fold.collapsed}
            compact={projectHeader || Boolean(leadingIcon)}
          />
        ) : null}
        {titleAccessory}
        {summary}
      </div>
      {actions == null ? null : <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  )
}
