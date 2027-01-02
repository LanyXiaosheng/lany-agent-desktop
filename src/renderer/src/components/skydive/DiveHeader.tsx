import {
  AppWindow,
  ArrowLeft,
  ChevronDown,
  Eye,
  MessageSquareText,
  Mic,
  MicOff,
  Play,
  Square,
  X
} from 'lucide-react'
import type { DiveMode, DiveStateSnapshot } from '../../../../shared/skydive/skydive-types'
import { LanySigilAvatar } from '../bots/LanySigilAvatar'
import type { useDiveVoiceInput } from './use-dive-voice-input'

const MODE_META: readonly { id: DiveMode; label: string }[] = [
  { id: 'ask', label: '看屏问' },
  { id: 'guide', label: '精准指' },
  { id: 'act', label: '帮我做' }
]

export type Pane = 'compose' | 'targets' | 'models' | 'history'

type Props = {
  state: DiveStateSnapshot
  isWorking: boolean
  voice: ReturnType<typeof useDiveVoiceInput>
  voiceError: string | null
  draft: string
  showPane: Pane
  openTargets: () => void
  closePane: () => void
  toggleMic: () => void
}

export function DiveHeader({
  state,
  isWorking,
  voice,
  voiceError,
  draft,
  showPane,
  openTargets,
  closePane,
  toggleMic
}: Props): React.JSX.Element {
  const busy = isWorking || !!state.pendingApproval || !!state.pendingForegroundUpgrade
  const driving = state.driving && isWorking
  const targetName = state.pinnedTarget?.appName ?? state.activeTargetApp
  const toggleExpanded = (): void => {
    void window.api.skydive?.setExpanded(!state.expanded)
  }

  return (
    <div className="dive-drag dive-header-bar flex h-[47px] items-center gap-2 pr-2.5 pl-3">
      <button
        type="button"
        aria-label={state.expanded ? '收起 Lany Dive' : '展开 Lany Dive'}
        onClick={toggleExpanded}
        className="dive-no-drag dive-pressable relative flex size-6 shrink-0 items-center justify-center rounded-full"
      >
        <LanySigilAvatar
          mascotId="A1"
          seed="lany-dive"
          status={isWorking || voice.listening ? 'working' : null}
          className="size-6"
        />
      </button>

      {state.expanded && !busy ? (
        <div
          key={`open-${showPane}`}
          className="dive-no-drag dive-header-swap flex min-w-0 flex-1 items-center gap-1.5"
        >
          {showPane === 'compose' ? (
            <>
              <button
                type="button"
                title={
                  state.pinnedTarget?.windowTitle
                    ? `${targetName} · ${state.pinnedTarget.windowTitle}（点击切换目标窗口）`
                    : '点击选择目标桌面窗口'
                }
                onClick={openTargets}
                className="dive-pressable flex h-6 min-w-0 max-w-[140px] items-center gap-1 rounded-full bg-foreground/[0.05] px-2 text-[11.5px] font-medium text-foreground/90 hover:bg-foreground/[0.09]"
              >
                <AppWindow className="size-3 shrink-0 text-muted-foreground" />
                <span className="truncate">{targetName ?? '选择窗口'}</span>
              </button>
              <div
                role="group"
                aria-label="操作模式"
                className="dive-modes ml-auto flex min-w-0 items-center justify-end rounded-full bg-foreground/[0.04] p-0.5"
              >
                {MODE_META.map(({ id, label }) => {
                  const Icon = { ask: MessageSquareText, guide: Eye, act: Play }[id]
                  const active = state.mode === id
                  return (
                    <button
                      type="button"
                      key={id}
                      aria-pressed={active}
                      onClick={() => void window.api.skydive?.setMode(id)}
                      className={`dive-pressable flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap ${
                        active
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="size-3" />
                      {label}
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={closePane}
              className="dive-pressable -ml-1 flex h-7 items-center gap-1.5 rounded-full px-2 text-[12.5px] font-medium text-foreground hover:bg-foreground/[0.06]"
            >
              <ArrowLeft className="size-3.5 text-muted-foreground" />
              <span>
                {showPane === 'models'
                  ? '选择模型'
                  : showPane === 'targets'
                    ? '选择目标窗口'
                    : '最近动作'}
              </span>
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={toggleExpanded}
          className="dive-no-drag flex min-w-0 flex-1 flex-col text-left"
        >
          <div className="flex max-w-full items-center gap-1.5">
            <span className="shrink-0 text-[12.5px] font-semibold tracking-tight text-foreground">
              {driving ? '前台执行中' : 'Lany Dive'}
            </span>
            {!driving && (
              <span className="shrink-0 rounded-md bg-foreground/[0.06] px-1.5 py-[1px] text-[10px] font-medium text-muted-foreground">
                {MODE_META.find((m) => m.id === state.mode)?.label}
              </span>
            )}
            {targetName ? (
              <span className="truncate text-[10.5px] text-muted-foreground/80">
                · {targetName}
              </span>
            ) : null}
          </div>
          <span className="max-w-full truncate text-[11px] leading-tight text-muted-foreground">
            {driving
              ? state.escapeRegistered
                ? '移动鼠标或按 Esc 立即停止'
                : '移动鼠标或点停止'
              : state.pendingApproval || state.pendingForegroundUpgrade
                ? '等待确认'
                : voice.listening
                  ? draft || '正在聆听…'
                  : voiceError || state.statusMessage}
          </span>
        </button>
      )}

      <div className="dive-no-drag flex shrink-0 items-center gap-0.5">
        {isWorking || state.phase === 'guiding' ? (
          <button
            type="button"
            title={state.escapeRegistered ? '紧急停止 (Esc)' : '紧急停止'}
            onClick={() => void window.api?.skydive?.emergencyStop()}
            className="dive-pressable flex size-7 items-center justify-center rounded-full bg-foreground text-background shadow-xs hover:opacity-85"
          >
            <Square className="size-3 fill-current" />
          </button>
        ) : !state.expanded ||
          (state.pendingApproval && !state.pendingApproval.requiresPhysicalClick) ? (
          <button
            type="button"
            title={voice.listening ? '停止聆听' : '语音指令'}
            onClick={toggleMic}
            className={`dive-pressable flex size-7 items-center justify-center rounded-full ${
              voice.listening
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground'
            }`}
          >
            {voice.listening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
          </button>
        ) : null}

        <button
          type="button"
          title={state.expanded ? '收起' : '展开'}
          onClick={toggleExpanded}
          className="dive-pressable flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
        >
          <ChevronDown
            className={`size-3.5 transition-transform duration-200 ${state.expanded ? 'rotate-180' : ''}`}
          />
        </button>

        <button
          type="button"
          title="隐藏灵动岛"
          onClick={() => void window.api?.skydive?.setIslandOpen(false)}
          className="dive-pressable flex size-6 items-center justify-center rounded-full text-muted-foreground/75 hover:bg-foreground/[0.06] hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  )
}
