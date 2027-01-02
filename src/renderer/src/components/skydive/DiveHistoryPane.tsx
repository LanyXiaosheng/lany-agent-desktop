import type { DiveAuditEntry } from '../../../../shared/skydive/skydive-types'
import { Button } from '../ui/button'

type Props = {
  entries: DiveAuditEntry[]
  onClear: () => void
}

const STATUS_LABELS: Record<DiveAuditEntry['status'], string> = {
  ok: '完成',
  error: '失败',
  cancelled: '取消',
  blocked: '拦截'
}

export function DiveHistoryPane({ entries, onClear }: Props): React.JSX.Element {
  return (
    <div className="dive-pane-enter px-3 pt-2 pb-3">
      <div className="scrollbar-sleek max-h-56 divide-y divide-border/40 overflow-y-auto">
        {entries.map((item) => (
          <div key={item.id} className="flex items-center gap-2 py-2 text-xs">
            <span
              className={`shrink-0 rounded-md px-1.5 py-[1px] text-[10px] font-medium ${
                item.status === 'ok'
                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  : item.status === 'error'
                    ? 'bg-destructive/12 text-destructive'
                    : 'bg-foreground/[0.06] text-muted-foreground'
              }`}
            >
              {STATUS_LABELS[item.status]}
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere text-foreground/90">
              {item.actionSummary}
            </span>
            <span className="text-2xs shrink-0 text-muted-foreground">{item.durationMs} ms</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-end border-t border-border/50 pt-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 rounded-lg text-xs text-muted-foreground"
          onClick={onClear}
        >
          清空记录
        </Button>
      </div>
    </div>
  )
}
