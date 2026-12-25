import React from 'react'
import { GitPullRequest } from 'lucide-react'

export function ChecksPanelEmptyCard({
  title,
  description,
  children
}: {
  title: string
  description: string
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <div data-lany-checks-empty="" className="px-3.5 py-4">
      <div className="rounded-[14px] border border-border/70 bg-muted/20 p-4">
        <div className="mb-3 flex size-9 items-center justify-center rounded-[10px] border border-border/70 bg-background text-muted-foreground">
          <GitPullRequest className="size-4" />
        </div>
        <div className="text-[13.5px] font-semibold tracking-[-0.01em] text-foreground">
          {title}
        </div>
        <div className="mt-1 text-xs leading-[1.55] text-muted-foreground">{description}</div>
        {children}
      </div>
    </div>
  )
}
