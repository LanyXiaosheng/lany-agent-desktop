import { useEffect, useState } from 'react'
import { Radio } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME } from '../sidebar/chrome/sidebar-nav-controls'

type LanyDiveSidebarEntryProps = {
  cleanMode: boolean
}

export function LanyDiveSidebarEntry({
  cleanMode
}: LanyDiveSidebarEntryProps): React.JSX.Element | null {
  const [islandOpen, setIslandOpen] = useState(false)
  const [shortcutLabel, setShortcutLabel] = useState(
    navigator.userAgent.includes('Mac') ? '⌘⇧Space' : 'Ctrl+⇧+Space'
  )

  useEffect(() => {
    const skydive = window.api?.skydive
    if (!skydive) {
      return
    }
    void skydive.getState().then((snapshot) => {
      if (snapshot) {
        setIslandOpen(snapshot.islandOpen)
        setShortcutLabel(snapshot.shortcutLabel)
      }
    })
    return skydive.onStateChanged((snapshot) => {
      setIslandOpen(snapshot.islandOpen)
      setShortcutLabel(snapshot.shortcutLabel)
    })
  }, [])

  if (!window.api?.skydive) {
    return null
  }

  return (
    <button
      type="button"
      onClick={() => void window.api?.skydive?.toggleIsland()}
      aria-pressed={islandOpen}
      title={`Lany Dive 悬浮智能岛 (${shortcutLabel})`}
      className={cn(
        'flex h-[32px] w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] font-medium tracking-tight transition-colors',
        islandOpen
          ? 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
          : 'text-worktree-sidebar-foreground hover:bg-worktree-sidebar-foreground/[0.05]'
      )}
    >
      <Radio
        className={cn(
          cleanMode ? 'size-[15px]' : 'size-4',
          'shrink-0',
          !islandOpen && !cleanMode && SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME
        )}
        strokeWidth={islandOpen ? 2 : 1.7}
      />
      <span className="flex-1 truncate">Lany Dive</span>
      {islandOpen ? (
        <span className="size-1.5 shrink-0 rounded-full bg-primary" />
      ) : (
        <span className="shrink-0 font-mono text-[10px] text-worktree-sidebar-foreground/45">
          {shortcutLabel}
        </span>
      )}
    </button>
  )
}
