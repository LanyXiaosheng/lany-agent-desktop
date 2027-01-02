import { ShieldAlert } from 'lucide-react'
import type { DivePendingApproval } from '../../../../shared/skydive/skydive-types'
import { Button } from '../ui/button'
import { SecuritySurface } from '../ui/security-surface'

type DiveApprovalCardProps = {
  approval: DivePendingApproval
  onApprove: (id: string) => void
  onReject: (id: string) => void
}

export function DiveApprovalCard({
  approval,
  onApprove,
  onReject
}: DiveApprovalCardProps): React.JSX.Element {
  return (
    <SecuritySurface>
      <section className="space-y-2 px-4 pb-3 text-foreground">
        <div className="flex items-center gap-2 text-sm font-medium">
          <ShieldAlert className="size-4" />
          操作确认
        </div>
        <p className="scrollbar-sleek max-h-32 overflow-y-auto text-sm wrap-anywhere">
          {approval.summary}
        </p>
        <p className="text-xs text-muted-foreground">{approval.detail}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => onReject(approval.id)}>
            取消
          </Button>
          <Button size="sm" onClick={() => onApprove(approval.id)}>
            允许执行
          </Button>
        </div>
      </section>
    </SecuritySurface>
  )
}
