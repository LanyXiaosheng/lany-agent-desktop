import { useLayoutEffect, useState } from 'react'
import type { DiveOverlayState } from '../../../../shared/skydive/skydive-types'

const INITIAL_OVERLAY: DiveOverlayState = {
  active: false,
  mode: 'ask',
  phase: 'idle',
  statusLabel: '',
  annotations: []
}

export function DiveOverlayApp(): React.JSX.Element {
  const [overlay, setOverlay] = useState<DiveOverlayState>(INITIAL_OVERLAY)

  useLayoutEffect(() => {
    const off = window.api?.skydive?.onOverlayChanged((next) => {
      setOverlay(next)
    })
    return () => {
      off?.()
    }
  }, [])

  return (
    <div className="pointer-events-none relative h-screen w-screen overflow-hidden bg-transparent">
      {overlay.active && overlay.mode === 'act' && (
        <>
          <div className="dive-edge dive-edge-glow" />
          <div className="dive-edge" />
        </>
      )}

      {overlay.annotations.map((item) => {
        if (item.kind === 'ripple' && item.point) {
          return (
            <div
              key={item.id}
              className="pointer-events-none fixed"
              style={{ left: item.point.x, top: item.point.y }}
            >
              <span className="dive-click-ripple-ring" />
              <span className="dive-click-ripple-dot" />
              {item.label ? (
                <div className="dive-surface-shell absolute top-4 left-4 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-foreground">
                  {item.label}
                </div>
              ) : null}
            </div>
          )
        }
        if (!item.rect) {
          return null
        }
        const pad = 4
        const left = Math.max(4, item.rect.x - pad)
        const top = Math.max(4, item.rect.y - pad)
        const width = Math.max(24, item.rect.width + pad * 2)
        const height = Math.max(20, item.rect.height + pad * 2)
        return (
          <div
            key={item.id}
            className="dive-guide-highlight pointer-events-none fixed rounded-lg border-2 border-primary"
            style={{
              left,
              top,
              width,
              height,
              background: 'color-mix(in srgb, var(--primary) 10%, transparent)'
            }}
          >
            <div
              style={{ top: top < 44 ? height + 8 : -36 }}
              className="dive-surface-shell absolute left-0 flex max-w-[90vw] items-center gap-2 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap text-foreground"
            >
              <span className="inline-block size-2 rounded-full bg-primary" />
              <span>{item.label}</span>
              {item.sublabel ? (
                <span className="font-normal text-muted-foreground">{item.sublabel}</span>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
