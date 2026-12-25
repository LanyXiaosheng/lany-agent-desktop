import React from 'react'
import { CheckCircle2 } from 'lucide-react'

export function EmptyState({
  heading,
  supportingText
}: {
  heading: string
  supportingText: string
}): React.JSX.Element {
  return (
    <div
      data-lany-sc-empty=""
      className="mx-3 mt-2 mb-2.5 flex items-start gap-2.5 rounded-[12px] border border-border/70 bg-muted/25 px-3.5 py-3"
    >
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-border/65 bg-background text-emerald-600/80 dark:text-emerald-400/80">
        <CheckCircle2 className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium leading-5 text-foreground [overflow-wrap:anywhere]">
          {heading}
        </div>
        <div className="mt-0.5 text-[11.5px] leading-4 text-muted-foreground [overflow-wrap:anywhere]">
          {supportingText}
        </div>
      </div>
    </div>
  )
}
