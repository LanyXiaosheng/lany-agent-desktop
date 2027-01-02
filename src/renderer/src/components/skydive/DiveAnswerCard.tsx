import { useState } from 'react'
import { Check, Copy, Sparkles, X } from 'lucide-react'
import type { DiveAskAnswer } from '../../../../shared/skydive/skydive-types'
import { Button } from '../ui/button'

type Props = {
  answer: DiveAskAnswer
  onHandoff: () => void
  onDismiss: () => void
}

export function DiveAnswerCard({ answer, onHandoff, onDismiss }: Props): React.JSX.Element {
  const [copied, setCopied] = useState(false)

  const copyText = async (): Promise<void> => {
    if (!answer.text) {
      return
    }
    await navigator.clipboard?.writeText(answer.text).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="dive-pane-enter mb-2 rounded-xl border border-border/65 bg-background/85 p-3 text-xs shadow-2xs">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="truncate font-medium text-foreground/85">{answer.targetApp}</span>
        {answer.model && (
          <>
            <span>·</span>
            <span className="truncate">{answer.model.split('/').pop()}</span>
          </>
        )}
        <div className="flex-auto" />
        <button
          type="button"
          title="复制回答"
          onClick={() => void copyText()}
          className="dive-pressable flex size-5 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {copied ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />}
        </button>
        <button
          type="button"
          title="收起回答"
          onClick={onDismiss}
          className="dive-pressable flex size-5 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="size-3" />
        </button>
      </div>

      <div className="scrollbar-sleek max-h-56 overflow-y-auto pr-1 text-[12.5px] leading-relaxed whitespace-pre-wrap select-text text-foreground/95 wrap-anywhere">
        {answer.text || (answer.streaming ? '正在分析当前窗口画面…' : '')}
        {answer.streaming && (
          <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-primary align-middle" />
        )}
      </div>

      {!answer.streaming && answer.text && (
        <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-border/50 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onHandoff}
            className="h-6 rounded-lg px-2 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <Sparkles className="size-3" />
            带图派单给主 Agent
          </Button>
        </div>
      )}
    </div>
  )
}
