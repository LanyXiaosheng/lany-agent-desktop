import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'

export type CopyLanyIdMenuItemCopy = {
  label: string
  tooltip: string
  copied: string
  failed: string
}

// Module level: React Compiler can't lower try/catch/finally inside a component.
async function copyLanyId(
  resolveLanySessionId: () => Promise<string | null>,
  copy: CopyLanyIdMenuItemCopy,
  onSettled: (() => void) | undefined
): Promise<void> {
  try {
    const lanySessionId = await resolveLanySessionId()
    if (lanySessionId) {
      await window.api.ui.writeClipboardText(lanySessionId)
      toast.success(copy.copied)
    } else {
      toast.error(copy.failed)
    }
  } catch {
    toast.error(copy.failed)
  } finally {
    onSettled?.()
  }
}

/** Copies a Lany Agent id the host resolves at click, `lany_session_id:<id>`; null resolves as a failure. */
export function CopyLanyIdMenuItem({
  resolveLanySessionId,
  copy,
  onSettled
}: {
  resolveLanySessionId: () => Promise<string | null>
  copy: CopyLanyIdMenuItemCopy
  onSettled?: () => void
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <DropdownMenuItem onSelect={() => void copyLanyId(resolveLanySessionId, copy, onSettled)}>
          <Copy />
          {copy.label}
        </DropdownMenuItem>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8} className="max-w-[220px]">
        {copy.tooltip}
      </TooltipContent>
    </Tooltip>
  )
}

/** Copies the chat's Lany Agent session ID from the host: `lany_session_id:<root>`, which `/clear` keeps. */
export function NativeChatCopyLanySessionIdMenuItem({
  resolveLanySessionId
}: {
  resolveLanySessionId: () => Promise<string | null>
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <CopyLanyIdMenuItem
      resolveLanySessionId={resolveLanySessionId}
      copy={{
        label: t(
          'components.native-chat.contextMenu.copyLanySessionId',
          'Copy Lany Agent Session ID'
        ),
        tooltip: t(
          'components.native-chat.contextMenu.lanySessionIdTooltip',
          "Lany Agent's ID for this chat, separate from the agent CLI's own session ID. Agents use it to refer to each other through Lany Agent."
        ),
        copied: t(
          'components.native-chat.contextMenu.lanySessionIdCopied',
          'Lany Agent session ID copied'
        ),
        failed: t(
          'components.native-chat.contextMenu.lanySessionIdCopyFailed',
          'Unable to copy Lany Agent session ID'
        )
      }}
    />
  )
}
