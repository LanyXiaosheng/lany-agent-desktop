import React from 'react'
import { DropdownMenuShortcut } from '@/components/ui/dropdown-menu'
import { SwitchIndicator } from '@/components/ui/switch'
import { cn } from '@/lib/class-names'

export function FilterToggleRow({
  icon,
  label,
  ariaLabel,
  checked,
  onChange,
  shortcutLabel,
  indented = false
}: {
  icon: React.ReactNode
  label: string
  /** Full sentence for assistive tech when `label` only reads in visual context. */
  ariaLabel?: string
  checked: boolean
  onChange: (next: boolean) => void
  shortcutLabel?: string
  indented?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={cn(
        // Avoid px-* because Tailwind v4 padding-inline outranks physical pl-* indentation.
        'flex min-h-[29px] w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--lany-menu-item-radius,8px)] py-1 pr-2 text-left text-[12.5px] font-normal transition-colors duration-100 hover:bg-[var(--lany-menu-item-hover,var(--muted))] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
        indented ? 'pl-7' : 'pl-2'
      )}
    >
      <span
        className={cn(
          'inline-flex min-w-0 items-center gap-2',
          indented ? 'text-muted-foreground' : 'text-foreground'
        )}
      >
        <span className="shrink-0 text-muted-foreground">{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-2">
        {shortcutLabel ? <DropdownMenuShortcut>{shortcutLabel}</DropdownMenuShortcut> : null}
        <SwitchIndicator checked={checked} size="compact" />
      </span>
    </button>
  )
}
