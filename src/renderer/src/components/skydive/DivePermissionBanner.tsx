import { ShieldAlert } from 'lucide-react'
import type { DivePermissionsStatus } from '../../../../shared/skydive/skydive-types'

type Props = {
  permissions: DivePermissionsStatus
  onRequest: (id: 'accessibility' | 'screenshots') => void
}

export function DivePermissionBanner({ permissions, onRequest }: Props): React.JSX.Element | null {
  const missingAx = permissions.accessibility === 'denied'
  const missingScreen = permissions.screenshots === 'denied'
  if (!missingAx && !missingScreen) {
    return null
  }
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-xl bg-foreground/[0.045] px-2.5 py-2 text-[11.5px] text-muted-foreground">
      <ShieldAlert className="size-3.5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">需授予系统权限以看屏与操控：</span>
      {missingAx && (
        <button
          type="button"
          onClick={() => onRequest('accessibility')}
          className="dive-pressable rounded-md bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-2xs ring-1 ring-border/70 hover:bg-accent"
        >
          辅助功能
        </button>
      )}
      {missingScreen && (
        <button
          type="button"
          onClick={() => onRequest('screenshots')}
          className="dive-pressable rounded-md bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-2xs ring-1 ring-border/70 hover:bg-accent"
        >
          屏幕录制
        </button>
      )}
    </div>
  )
}
