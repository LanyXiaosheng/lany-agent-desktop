import { SquarePen } from 'lucide-react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { cn } from '@/lib/class-names'
import { appStoreActions } from '@/store/actions'

/** Clean-mode 新建会话: returns to the design v4 welcome landing instead of opening the composer modal. */
export function LanySidebarNewTaskButton({
  hasProjects
}: {
  hasProjects: boolean
}): React.JSX.Element {
  const activeView = useAppStoreKey('activeView')
  const activeWorktreeId = useAppStoreKey('activeWorktreeId')
  const activePendingCreationId = useAppStoreKey('activePendingCreationId')
  const active =
    activeView === 'terminal' && activeWorktreeId === null && activePendingCreationId === null
  return (
    <button
      type="button"
      onClick={() => {
        appStoreActions.setActiveView('terminal')
        appStoreActions.setActiveWorktree(null)
      }}
      data-lany-new-task-button=""
      data-lany-new-task-active={active ? '' : undefined}
      className={cn(
        'group flex h-[32px] w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] font-medium tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-worktree-sidebar-ring',
        active
          ? 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
          : 'text-worktree-sidebar-foreground hover:bg-worktree-sidebar-foreground/[0.05]'
      )}
    >
      <SquarePen className="size-[15px] shrink-0 opacity-80" strokeWidth={1.7} />
      <span className="min-w-0 flex-1 truncate">{hasProjects ? '新建会话' : '添加项目'}</span>
      <span className="shrink-0 rounded bg-worktree-sidebar-foreground/[0.055] px-1.5 py-0.5 font-mono text-[10px] leading-none text-worktree-sidebar-foreground/50">
        ⌘N
      </span>
    </button>
  )
}
