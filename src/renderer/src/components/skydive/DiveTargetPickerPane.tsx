import { useEffect, useState } from 'react'
import { AppWindow, Check, RefreshCw, Unlink2 } from 'lucide-react'
import type {
  DiveTargetAppSummary,
  DiveTargetWindow
} from '../../../../shared/skydive/skydive-types'
import { Button } from '../ui/button'

type Props = {
  pinnedTarget: DiveTargetWindow | null
  onSelect: (target: DiveTargetWindow | null) => void
  onClose: () => void
}

export function DiveTargetPickerPane({
  pinnedTarget,
  onSelect,
  onClose
}: Props): React.JSX.Element {
  const [apps, setApps] = useState<DiveTargetAppSummary[]>([])
  const [loading, setLoading] = useState(true)

  const load = (): void => {
    const skydive = window.api?.skydive
    if (!skydive) {
      setLoading(false)
      return
    }
    setLoading(true)
    void skydive
      .listTargets()
      .then((list) => setApps(list ?? []))
      .catch(() => setApps([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const pick = (target: DiveTargetWindow | null): void => {
    onSelect(target)
    onClose()
  }

  return (
    <div className="dive-pane-enter space-y-2 px-3 pt-2 pb-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => pick(null)}
          className="dive-pressable flex items-center gap-1.5 rounded-lg bg-foreground/[0.05] px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
        >
          <Unlink2 className="size-3.5 text-muted-foreground" />
          自动跟随当前窗口
        </button>
        <Button
          type="button"
          variant="ghost-muted"
          size="sm"
          disabled={loading}
          onClick={load}
          className="h-7 px-2 text-xs"
        >
          <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
          刷新
        </Button>
      </div>

      <div className="scrollbar-sleek max-h-60 space-y-1 overflow-y-auto pr-0.5">
        {loading && !apps.length ? (
          <p className="py-4 text-center text-muted-foreground">正在扫描运行中的桌面窗口…</p>
        ) : !apps.length ? (
          <p className="py-4 text-center text-muted-foreground">
            未发现其他桌面窗口，请先开启目标应用或授予辅助功能权限
          </p>
        ) : (
          apps.map((app) => {
            const winList = app.windows.length
              ? app.windows
              : [
                  {
                    id: null,
                    index: 0,
                    title: app.name,
                    isMain: true,
                    bounds: { x: 0, y: 0, width: 1280, height: 800 }
                  }
                ]
            return winList.map((win) => {
              const isSelected =
                pinnedTarget?.appName === app.name &&
                (win.id === null || pinnedTarget.windowId === win.id)
              return (
                <button
                  key={`${app.pid}-${win.id ?? win.index}`}
                  type="button"
                  onClick={() =>
                    pick({
                      appName: app.name,
                      bundleId: app.bundleId,
                      windowId: win.id,
                      windowTitle: win.title,
                      bounds: win.bounds,
                      pinned: true
                    })
                  }
                  className={`dive-pressable flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-accent text-foreground'
                      : 'text-foreground/85 hover:bg-foreground/[0.05]'
                  }`}
                >
                  <AppWindow className="size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{app.name}</div>
                    {win.title && win.title !== app.name && (
                      <div className="truncate text-[11px] text-muted-foreground">{win.title}</div>
                    )}
                  </div>
                  {isSelected && <Check className="size-3.5 shrink-0 text-primary" />}
                </button>
              )
            })
          })
        )}
      </div>
    </div>
  )
}
