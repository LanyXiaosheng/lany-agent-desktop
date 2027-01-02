import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, XCircle } from 'lucide-react'
import type { DiveStepTraceEntry } from '../../../../shared/skydive/skydive-types'

type Props = {
  steps: readonly DiveStepTraceEntry[]
}

export function DiveStepTraceList({ steps }: Props): React.JSX.Element | null {
  if (!steps.length) {
    return null
  }
  return (
    <div className="scrollbar-sleek mt-2 max-h-40 space-y-1 overflow-y-auto pr-0.5">
      {steps.map((item) => (
        <div
          key={item.id}
          className="flex items-center gap-2 rounded-lg bg-foreground/[0.035] px-2.5 py-1.5 text-[11.5px]"
        >
          {item.status === 'running' ? (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
          ) : item.status === 'ok' ? (
            <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
          ) : item.status === 'retrying' ? (
            <RotateCcw className="size-3.5 shrink-0 text-muted-foreground" />
          ) : item.status === 'blocked' ? (
            <AlertTriangle className="size-3.5 shrink-0 text-muted-foreground" />
          ) : (
            <XCircle className="size-3.5 shrink-0 text-destructive" />
          )}
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">#{item.step}</span>
          <span className="min-w-0 flex-1 truncate text-foreground/90">{item.summary}</span>
          {item.verification && (
            <span className="shrink-0 rounded bg-foreground/[0.06] px-1.5 py-0.5 text-[10px] text-muted-foreground">
              {item.verification}
            </span>
          )}
          {item.durationMs !== undefined && (
            <span className="shrink-0 font-mono text-[10px] text-muted-foreground tabular-nums">
              {item.durationMs}ms
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
