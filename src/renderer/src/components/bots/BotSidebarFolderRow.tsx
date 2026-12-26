import React, { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  FolderInput,
  FolderMinus,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Trash2
} from 'lucide-react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ImeInput } from '@/lib/text-input/ime/ime-text-field'
import { cn } from '@/lib/class-names'
import {
  closeCreateBotFolderDialog,
  createBotFolder,
  deleteBotFolder,
  folderIdForEntry,
  moveEntryToBotFolder,
  openCreateBotFolderDialog,
  renameBotFolder,
  toggleBotFolderCollapsed,
  useBotFolderDialogRequest,
  useBotFolders,
  type BotSidebarFolder
} from './bot-folders-store'

/** Quiet v6 custom folder header inside the Bots sidebar. */
export function BotSidebarFolderRow({
  folder,
  count,
  hasUnread,
  hasWorking
}: {
  folder: BotSidebarFolder
  count: number
  hasUnread: boolean
  hasWorking: boolean
}): React.JSX.Element {
  const [renaming, setRenaming] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [draftName, setDraftName] = useState(folder.name)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (renaming) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [renaming])

  const commitRename = (): void => {
    const trimmed = draftName.trim()
    if (trimmed && trimmed !== folder.name) {
      renameBotFolder(folder.id, trimmed)
    } else {
      setDraftName(folder.name)
    }
    setRenaming(false)
  }

  const startRename = (): void => {
    setDraftName(folder.name)
    setRenaming(true)
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          data-lany-bot-folder={folder.id}
          className="group/bot-folder mt-0.5 ml-2.5 flex h-[30px] items-center gap-1 rounded-[7px] px-2 text-[11.5px] font-medium text-muted-foreground/80 transition-colors first:mt-0 hover:bg-worktree-sidebar-foreground/[0.04] hover:text-foreground"
        >
          <button
            type="button"
            onClick={() => toggleBotFolderCollapsed(folder.id)}
            onDoubleClick={(event) => {
              event.stopPropagation()
              startRename()
            }}
            aria-expanded={!folder.collapsed}
            className="flex min-w-0 flex-1 items-center gap-1 text-left outline-none"
          >
            {renaming ? (
              <ImeInput
                ref={inputRef}
                value={draftName}
                maxLength={48}
                onClick={(event) => event.stopPropagation()}
                onChange={(event) => setDraftName(event.target.value)}
                onBlur={commitRename}
                onKeyDown={(event) => {
                  event.stopPropagation()
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    commitRename()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    setDraftName(folder.name)
                    setRenaming(false)
                  }
                }}
                className="h-5 min-w-0 flex-1 rounded-[5px] border border-border bg-background px-1.5 text-[11.5px] font-medium text-foreground outline-none"
              />
            ) : (
              <>
                <span className="truncate">{folder.name}</span>
                <ChevronRight
                  className={cn(
                    'size-3 shrink-0 text-muted-foreground/65 transition-[transform,opacity] duration-150',
                    folder.collapsed
                      ? 'opacity-75'
                      : 'rotate-90 opacity-0 group-hover/bot-folder:opacity-80 group-focus-within/bot-folder:opacity-80'
                  )}
                />
              </>
            )}
          </button>

          {folder.collapsed && (hasUnread || hasWorking) ? (
            <span
              aria-hidden
              className="size-1.5 shrink-0 rounded-full bg-[var(--lany-cobalt)]"
              title={hasWorking ? '有智能体运行中' : '有未读消息'}
            />
          ) : null}

          <div className="relative flex size-5 shrink-0 items-center justify-end">
            <span
              className={cn(
                'pointer-events-none text-[11px] tabular-nums text-muted-foreground/55 transition-opacity duration-150 group-hover/bot-folder:opacity-0 group-focus-within/bot-folder:opacity-0',
                menuOpen && 'opacity-0'
              )}
            >
              {count}
            </span>

            <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="分组操作"
                  onClick={(event) => event.stopPropagation()}
                  className={cn(
                    'absolute inset-0 flex items-center justify-center rounded-[5px] text-muted-foreground transition-opacity duration-150 hover:bg-worktree-sidebar-foreground/[0.08] hover:text-foreground group-hover/bot-folder:pointer-events-auto group-hover/bot-folder:opacity-100 group-focus-within/bot-folder:pointer-events-auto group-focus-within/bot-folder:opacity-100',
                    menuOpen
                      ? 'pointer-events-auto bg-worktree-sidebar-foreground/[0.08] text-foreground opacity-100'
                      : 'pointer-events-none opacity-0'
                  )}
                >
                  <MoreHorizontal className="size-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="end" className="w-40">
                <DropdownMenuItem onSelect={startRename}>
                  <Pencil className="size-3.5" />
                  重命名分组
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => deleteBotFolder(folder.id)}>
                  <Trash2 className="size-3.5" />
                  解散分组
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-44">
        <ContextMenuItem onSelect={startRename}>
          <Pencil className="size-3.5" />
          重命名分组
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onSelect={() => deleteBotFolder(folder.id)}>
          <Trash2 className="size-3.5" />
          解散分组
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** Right-click submenu on every Bot or Group row: move into any custom folder or create a new one. */
export function BotMoveToFolderMenu({ entryId }: { entryId: string }): React.JSX.Element {
  const folders = useBotFolders()
  const currentFolderId = folderIdForEntry(folders, entryId)
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <FolderInput className="size-3.5" />
        移动到分组
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="w-48">
        {folders.map((folder) => {
          const active = folder.id === currentFolderId
          return (
            <ContextMenuItem
              key={folder.id}
              onSelect={() => moveEntryToBotFolder(entryId, active ? null : folder.id)}
            >
              <span className="flex size-3.5 shrink-0 items-center justify-center">
                {active ? <Check className="size-3.5" /> : null}
              </span>
              <span className="min-w-0 flex-1 truncate">{folder.name}</span>
            </ContextMenuItem>
          )
        })}
        {currentFolderId ? (
          <>
            {folders.length > 0 ? <ContextMenuSeparator /> : null}
            <ContextMenuItem onSelect={() => moveEntryToBotFolder(entryId, null)}>
              <FolderMinus className="size-3.5" />
              移出分组
            </ContextMenuItem>
          </>
        ) : null}
        {folders.length > 0 ? <ContextMenuSeparator /> : null}
        <ContextMenuItem onSelect={() => openCreateBotFolderDialog(entryId)}>
          <FolderPlus className="size-3.5" />
          新建分组…
        </ContextMenuItem>
      </ContextMenuSubContent>
    </ContextMenuSub>
  )
}

/** Clean v6 modal dialog for creating a new custom Bot folder. */
export function BotFolderCreateDialog(): React.JSX.Element {
  const request = useBotFolderDialogRequest()
  const [name, setName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (request) {
      setName('')
      const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [request])

  const handleSubmit = (event: React.FormEvent): void => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      return
    }
    createBotFolder(trimmed, request?.initialEntryId ? [request.initialEntryId] : [])
    closeCreateBotFolderDialog()
  }

  return (
    <Dialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) {
          closeCreateBotFolderDialog()
        }
      }}
    >
      <DialogContent className="max-w-[360px]">
        <DialogHeader>
          <DialogTitle>新建分组</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          <ImeInput
            ref={inputRef}
            value={name}
            maxLength={48}
            placeholder="例如：一人创意中枢、咸鱼自动化"
            onChange={(event) => setName(event.target.value)}
            className="h-9 w-full rounded-[8px] border border-transparent bg-muted/55 px-3 text-[13px] text-foreground placeholder:text-muted-foreground/65 outline-none transition-colors focus:border-foreground/20 focus:bg-background"
          />
          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={closeCreateBotFolderDialog}>
              取消
            </Button>
            <Button type="submit" size="sm" disabled={!name.trim()}>
              创建
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
