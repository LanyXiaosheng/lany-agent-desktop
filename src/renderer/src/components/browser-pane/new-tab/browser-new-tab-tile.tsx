import { X } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function BrowserNewTabTile({
  icon,
  label,
  subtitle,
  tooltip,
  onOpen,
  onRemove,
  removeLabel
}: {
  icon: React.ReactNode
  label: string
  subtitle?: string
  tooltip: string
  onOpen: () => void
  onRemove?: () => void
  removeLabel?: string
}): React.JSX.Element {
  return (
    <div className="group/tile relative min-w-0">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onOpen}
            className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-accent/75 active:scale-[0.99] focus-visible:bg-accent/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted/65 transition-colors duration-150 group-hover/tile:bg-background group-focus-visible/tile:bg-background">
              {icon}
            </span>
            <span className="min-w-0 flex-1 pr-4">
              <span className="block truncate text-[13px] font-medium leading-snug text-foreground">
                {label}
              </span>
              {subtitle ? (
                <span className="block truncate text-[11px] text-muted-foreground/80">
                  {subtitle}
                </span>
              ) : null}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={4}>
          {tooltip}
        </TooltipContent>
      </Tooltip>
      {onRemove ? (
        <button
          type="button"
          aria-label={removeLabel}
          onClick={onRemove}
          className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground/75 opacity-0 outline-none transition-[opacity,color,background-color] duration-150 group-hover/tile:opacity-100 group-focus-within/tile:opacity-100 hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3" />
        </button>
      ) : null}
    </div>
  )
}
