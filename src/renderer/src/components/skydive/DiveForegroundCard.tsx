import { AppWindow } from 'lucide-react'
import type { DiveForegroundUpgrade } from '../../../../shared/skydive/skydive-types'
import { Button } from '../ui/button'

type Props = {
  upgrade: DiveForegroundUpgrade
  onConfirm: (id: string) => void
  onDismiss: (id: string) => void
}

export function DiveForegroundCard({ upgrade, onConfirm, onDismiss }: Props): React.JSX.Element {
  return (
    <section className="dive-pane-enter space-y-2 px-4 pt-3 pb-3 text-foreground">
      <div className="flex items-center gap-2 text-sm font-medium">
        <AppWindow className="size-4 text-primary" />
        需要切到前台继续
      </div>
      <p className="text-xs font-medium text-foreground/90">
        {upgrade.targetApp} · {upgrade.actionSummary}
      </p>
      <p className="text-xs text-muted-foreground">{upgrade.reason}</p>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" size="sm" onClick={() => onDismiss(upgrade.id)}>
          取消
        </Button>
        <Button size="sm" onClick={() => onConfirm(upgrade.id)}>
          切前台继续
        </Button>
      </div>
    </section>
  )
}
