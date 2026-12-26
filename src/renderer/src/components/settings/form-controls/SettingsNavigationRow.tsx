import { cn } from '@/lib/class-names'
import type React from 'react'
import { ChevronRight } from 'lucide-react'

export function SettingsNavigationRow({
  icon,
  title,
  description,
  path,
  wrapPath,
  value,
  onClick
}: {
  icon?: React.ReactNode
  title: string
  description?: string
  path?: string
  wrapPath?: boolean
  value?: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      data-settings-row=""
      data-settings-row-hover=""
      onClick={onClick}
      // The ::after bleeds over the card's px-5 inset as the hit area, fill and focus ring, so the
      // edges stay clickable, the card's rounded clip shapes them, and the divider stays inset.
      className="group/nav-row @container/nav-row relative isolate flex w-full cursor-pointer items-center gap-3 py-3 text-left outline-none after:absolute after:-inset-x-5 after:-top-px after:bottom-0 after:-z-10 after:transition-colors hover:after:bg-[var(--lany-settings-row-hover,rgb(15_23_42/0.035))] focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
    >
      {icon ? (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--lany-settings-icon-well,var(--muted))] text-foreground/75 transition-colors group-hover/nav-row:text-foreground">
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-1 @xs/nav-row:flex-row @xs/nav-row:items-center @xs/nav-row:gap-3.5">
        <span className="min-w-0 flex-1">
          <span className="block wrap-anywhere text-[13.5px] leading-5 font-medium text-foreground">
            {title}
          </span>
          {path ? (
            <span
              className={cn(
                'mt-0.5 block font-mono text-[11.5px] text-muted-foreground/80',
                wrapPath ? 'wrap-anywhere' : 'truncate'
              )}
              title={path}
            >
              {path}
            </span>
          ) : null}
          {description ? (
            <span className="mt-0.5 block wrap-anywhere text-[12px] leading-[17.5px] text-muted-foreground/85">
              {description}
            </span>
          ) : null}
        </span>
        {value ? (
          <span
            className="wrap-anywhere text-[12.5px] text-muted-foreground @xs/nav-row:max-w-[45%] @xs/nav-row:truncate"
            title={value}
          >
            {value}
          </span>
        ) : null}
      </span>
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/65 transition-[transform,color] duration-150 group-hover/nav-row:translate-x-0.5 group-hover/nav-row:text-foreground/80" />
    </button>
  )
}
