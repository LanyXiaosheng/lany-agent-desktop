import React, { useCallback, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverAnchor } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useLatchedOpen } from '@/app-shell/root-surfaces/use-latched-open'

/** A one-off note anchored to the options button; opening the menu dismisses it. */
export type SidebarOptionsHint = {
  open: boolean
  onDismiss: () => void
  content: React.ReactNode
}

/** A sidebar section's options button (sliders) and the popover it opens. */
export function SidebarOptionsPopover({
  ariaLabel,
  tooltip,
  hasActiveFilters = false,
  preserveWorkspaceBoardOpen = false,
  onMenuOpenChange,
  hint,
  children
}: {
  ariaLabel: string
  tooltip: string
  hasActiveFilters?: boolean
  preserveWorkspaceBoardOpen?: boolean
  onMenuOpenChange?: (open: boolean) => void
  hint?: SidebarOptionsHint
  children: React.ReactNode
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const hasOpened = useLatchedOpen(open)
  const hintOpen = hint?.open === true
  const dismissHint = hint?.onDismiss
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) {
        dismissHint?.()
      }
      setOpen(next)
      onMenuOpenChange?.(next)
    },
    [dismissHint, onMenuOpenChange]
  )
  const preserveOpen = preserveWorkspaceBoardOpen ? '' : undefined
  return (
    <Popover
      open={hintOpen}
      onOpenChange={(next) => {
        if (!next) {
          dismissHint?.()
        }
      }}
    >
      <DropdownMenu modal={false} open={open} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <PopoverAnchor asChild>
                <Button
                  variant="ghost-muted"
                  size="icon-xs"
                  type="button"
                  className="relative"
                  aria-label={ariaLabel}
                  data-workspace-board-preserve-open={preserveOpen}
                >
                  <SlidersHorizontal className="size-3.5" strokeWidth={2.25} />
                  {hasActiveFilters ? (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute top-1 right-1 size-1.5 rounded-full bg-[var(--lany-cobalt,#2563eb)] ring-1 ring-worktree-sidebar"
                    />
                  ) : null}
                </Button>
              </PopoverAnchor>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {tooltip}
          </TooltipContent>
        </Tooltip>
        {hasOpened ? (
          <DropdownMenuContent
            side="right"
            align="start"
            sideOffset={8}
            className="w-64 pb-1.5"
            data-workspace-board-preserve-open={preserveOpen}
          >
            {children}
          </DropdownMenuContent>
        ) : null}
      </DropdownMenu>
      {hintOpen ? hint?.content : null}
    </Popover>
  )
}
