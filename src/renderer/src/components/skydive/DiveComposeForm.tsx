import {
  ArrowUp,
  Box,
  ChevronDown,
  Hand,
  History,
  Layers,
  Mic,
  MicOff,
  Sparkles
} from 'lucide-react'
import type {
  DiveProvidersDiscovery,
  DiveStateSnapshot
} from '../../../../shared/skydive/skydive-types'
import { Button } from '../ui/button'
import { DiveAnswerCard } from './DiveAnswerCard'
import { modelSource, modelTitle } from './DiveFastModelPanel'
import { DivePermissionBanner } from './DivePermissionBanner'
import { DiveStepTraceList } from './DiveStepTraceList'

const PROMPTS = {
  ask: '问点关于当前窗口的事，或输入 /sum /fix…',
  guide: '想找哪个按钮或设置？',
  act: '想让我帮你在当前窗口做什么？'
}

const QUICK_COMMANDS: readonly { label: string; value: string }[] = [
  { label: '总结当前页', value: '/sum ' },
  { label: '解释报错', value: '/ask 解释当前屏幕上的报错原因并给解决步骤' },
  { label: '带图派单修 Bug', value: '/fix ' }
]

type Props = {
  state: DiveStateSnapshot
  draft: string
  setDraft: (value: string) => void
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  providers: DiveProvidersDiscovery | null
  voiceListening: boolean
  voiceError: string | null
  onSubmit: (text: string) => void
  onHandoff: () => void
  onToggleMic: () => void
  onOpenModels: () => void
  onOpenHistory: () => void
}

export function DiveComposeForm({
  state,
  draft,
  setDraft,
  inputRef,
  providers,
  voiceListening,
  voiceError,
  onSubmit,
  onHandoff,
  onToggleMic,
  onOpenModels,
  onOpenHistory
}: Props): React.JSX.Element {
  const statusText = voiceError || state.lastError || state.statusMessage
  const showStatusBanner = Boolean(
    voiceError || state.lastError || state.phase === 'paused' || state.phase === 'guiding'
  )

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(draft)
      }}
      className="dive-pane-enter px-3 pt-2 pb-3"
    >
      <DivePermissionBanner
        permissions={state.permissions}
        onRequest={(id) => void window.api.skydive?.requestPermission(id)}
      />

      {state.askAnswer && (
        <DiveAnswerCard
          answer={state.askAnswer}
          onHandoff={onHandoff}
          onDismiss={() => void window.api.skydive?.clearAnswer()}
        />
      )}

      {state.stepTrace.length > 0 && !state.askAnswer && (
        <div className="mb-2">
          <DiveStepTraceList steps={state.stepTrace} />
        </div>
      )}

      {showStatusBanner && (
        <div
          role="status"
          className={`mb-2 rounded-xl px-2.5 py-2 text-xs leading-relaxed ${
            state.lastError || voiceError
              ? 'bg-destructive/[0.08] text-destructive'
              : 'bg-foreground/[0.04] text-muted-foreground'
          }`}
        >
          <p className="scrollbar-sleek max-h-16 overflow-y-auto wrap-anywhere">{statusText}</p>
        </div>
      )}

      <textarea
        ref={inputRef}
        aria-label="指令"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            e.currentTarget.form?.requestSubmit()
          }
        }}
        rows={2}
        placeholder={voiceListening ? '正在聆听…' : PROMPTS[state.mode]}
        className="scrollbar-sleek block w-full resize-none bg-transparent px-1 py-1 text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground"
      />

      {!draft && !state.askAnswer && (
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd.label}
              type="button"
              onClick={() => {
                if (cmd.value.endsWith(' ')) {
                  setDraft(cmd.value)
                  inputRef.current?.focus()
                } else {
                  onSubmit(cmd.value)
                }
              }}
              className="dive-pressable rounded-full bg-foreground/[0.045] px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {cmd.label}
            </button>
          ))}
        </div>
      )}

      <div className="dive-tools mt-2 flex items-center gap-1">
        <button
          type="button"
          title={`${modelSource(state.fastModel, providers)} · ${state.fastModel.model ?? providers?.recommended?.id ?? '自动选择'}`}
          onClick={onOpenModels}
          className="dive-pressable flex h-8 min-w-0 max-w-[165px] items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Box className="size-3.5 shrink-0" />
          <span className="truncate">{modelTitle(state.fastModel, providers)}</span>
          <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
        </button>

        {state.mode === 'act' && (
          <button
            type="button"
            title={
              state.actDelivery === 'background-first'
                ? '当前：后台静默优先（点击切换为前台接管）'
                : '当前：前台接管（点击切换为后台优先）'
            }
            onClick={() =>
              void window.api.skydive?.setActDelivery(
                state.actDelivery === 'background-first' ? 'foreground' : 'background-first'
              )
            }
            className="dive-pressable flex h-7 shrink-0 items-center gap-1 rounded-md bg-foreground/[0.045] px-2 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {state.actDelivery === 'background-first' ? (
              <>
                <Layers className="size-3" />
                后台优先
              </>
            ) : (
              <>
                <Hand className="size-3" />
                前台接管
              </>
            )}
          </button>
        )}

        <div className="flex-auto" />

        {!!state.recentAudit.length && (
          <Button
            variant="ghost-muted"
            type="button"
            className="dive-pressable size-8 shrink-0 rounded-full p-0"
            title="最近动作"
            onClick={onOpenHistory}
          >
            <History className="size-4" />
          </Button>
        )}
        <Button
          variant="ghost-muted"
          type="button"
          className="dive-pressable size-8 shrink-0 rounded-full p-0"
          title="带图预填到主窗口输入框"
          onClick={onHandoff}
        >
          <Sparkles className="size-4" />
        </Button>
        <Button
          variant={voiceListening ? 'secondary' : 'ghost-muted'}
          type="button"
          className="dive-pressable size-8 shrink-0 rounded-full p-0"
          title={voiceListening ? '停止聆听' : '语音指令'}
          onClick={onToggleMic}
        >
          {voiceListening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        </Button>
        <Button
          variant="composer-primary"
          type="submit"
          aria-label="执行"
          className="dive-pressable ml-0.5 size-8 shrink-0 rounded-full p-0"
          disabled={!draft.trim()}
        >
          <ArrowUp className="size-4" />
        </Button>
      </div>
    </form>
  )
}
