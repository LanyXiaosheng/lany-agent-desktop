import { useCallback, useEffect, useRef, useState } from 'react'
import type { DiveStateSnapshot } from '../../../../shared/skydive/skydive-types'
import { DiveAnswerCard } from './DiveAnswerCard'
import { DiveApprovalCard } from './DiveApprovalCard'
import { DiveComposeForm } from './DiveComposeForm'
import { DiveFastModelPanel } from './DiveFastModelPanel'
import { DiveForegroundCard } from './DiveForegroundCard'
import { DiveHeader, type Pane } from './DiveHeader'
import { DiveHistoryPane } from './DiveHistoryPane'
import { DiveStepTraceList } from './DiveStepTraceList'
import { DiveTargetPickerPane } from './DiveTargetPickerPane'
import { useDiveProviders } from './use-dive-providers'
import { useDiveVoiceInput } from './use-dive-voice-input'
import { useIslandShell } from './use-island-shell'

const DEFAULT_STATE: DiveStateSnapshot = {
  islandOpen: true,
  expanded: false,
  mode: 'ask',
  actDelivery: 'background-first',
  phase: 'idle',
  listening: false,
  liveTranscript: '',
  statusMessage: '看屏即问、精准指路或自动执行',
  activeTargetApp: null,
  pinnedTarget: null,
  permissions: { accessibility: 'unknown', screenshots: 'unknown', checkedAtMs: 0 },
  shortcutLabel: '⌘⇧Space',
  takeoverCount: 0,
  driving: false,
  escapeRegistered: false,
  askAnswer: null,
  stepTrace: [],
  pendingApproval: null,
  pendingForegroundUpgrade: null,
  recentAudit: [],
  fastModel: { configured: false, baseUrl: null, model: null },
  lastError: null
}

export function DiveIslandApp(): React.JSX.Element {
  const [state, setState] = useState<DiveStateSnapshot>(DEFAULT_STATE)
  const [draft, setDraft] = useState('')
  const [pane, setPane] = useState<Pane>('compose')
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const { providers, probing, refresh } = useDiveProviders(state.expanded && state.islandOpen)

  const isWorking =
    state.phase === 'observing' ||
    state.phase === 'thinking' ||
    state.phase === 'streaming' ||
    state.phase === 'acting' ||
    state.phase === 'handoff'

  const busy = isWorking || !!state.pendingApproval || !!state.pendingForegroundUpgrade
  const showPane = busy ? 'compose' : pane
  const { shell, panel } = useIslandShell(
    state.expanded,
    `${showPane}-${state.phase}-${Boolean(state.pendingApproval)}-${Boolean(state.pendingForegroundUpgrade)}-${Boolean(state.askAnswer)}-${state.stepTrace.length}-${Boolean(state.lastError)}`
  )
  const closePane = (): void => setPane('compose')

  useEffect(() => {
    const skydive = window.api?.skydive
    if (!skydive) {
      return
    }
    let current = true
    void skydive.getState().then((snapshot) => {
      if (current && snapshot) {
        setState(snapshot)
      }
    })
    const off = skydive.onStateChanged((next) => {
      current = false
      setState(next)
    })
    return () => {
      current = false
      off()
    }
  }, [])

  const submitPrompt = useCallback(
    async (text: string, source: 'voice' | 'text' | 'handoff' = 'text'): Promise<void> => {
      const cleaned = text.trim()
      if (!cleaned || !window.api?.skydive) {
        return
      }
      setVoiceError(null)
      setDraft('')
      if (
        source === 'voice' &&
        state.pendingApproval &&
        /^(?:允许|确认|好|allow|yes)$/iu.test(cleaned)
      ) {
        await window.api.skydive.approvePending(state.pendingApproval.id, 'voice')
        return
      }
      if (/^(?:停止|停|stop)$/iu.test(cleaned)) {
        await window.api.skydive.emergencyStop('已通过语音「停止」中止')
        return
      }
      await window.api.skydive.submitCommand({ prompt: cleaned, mode: state.mode, source })
    },
    [state.mode, state.pendingApproval]
  )

  const voice = useDiveVoiceInput({
    onPartial: (text) => {
      setDraft(text)
      void window.api?.skydive?.updateTranscript(text)
    },
    onFinal: (text) => {
      setDraft(text)
      void window.api?.skydive?.updateTranscript(text)
      if (state.mode === 'ask') {
        void submitPrompt(text, 'voice')
      }
    },
    onError: (message) => {
      setVoiceError(message)
      void window.api?.skydive?.setExpanded(true)
    }
  })

  const { stop } = voice
  useEffect(() => {
    if (!state.islandOpen || isWorking) {
      void stop()
    }
    if (!state.islandOpen || !state.expanded || busy) {
      setPane('compose')
    }
  }, [busy, isWorking, state.islandOpen, state.expanded, stop])

  useEffect(() => {
    if (state.expanded && state.islandOpen && showPane === 'compose' && !busy) {
      input.current?.focus({ preventScroll: true })
    }
  }, [state.expanded, state.islandOpen, showPane, busy])

  useEffect(() => {
    const escape = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.isComposing) {
        return
      }
      if (busy || state.phase === 'guiding') {
        void window.api.skydive?.emergencyStop()
      } else if (voice.listening) {
        void stop()
      } else if (pane !== 'compose') {
        setPane('compose')
      } else {
        void window.api.skydive?.setExpanded(false)
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [busy, state.phase, pane, voice.listening, stop])

  const toggleMic = (): void => {
    setVoiceError(null)
    if (voice.listening) {
      void voice.stop()
    } else {
      void voice.start()
    }
  }

  const handleHandoff = (): void => {
    const prompt = draft.trim() || state.liveTranscript || '请结合当前屏幕画面协助排查并修复'
    setDraft('')
    void window.api?.skydive?.handoffToAgent(prompt)
  }

  return (
    <div className="flex h-full w-full flex-col items-center p-2">
      <div
        ref={shell}
        data-open={state.expanded}
        data-pane-switch={showPane !== 'compose'}
        className="dive-island dive-surface-shell shrink-0 overflow-hidden text-foreground"
      >
        <DiveHeader
          state={state}
          isWorking={isWorking}
          voice={voice}
          voiceError={voiceError}
          draft={draft}
          showPane={showPane}
          openTargets={() => setPane(pane === 'targets' ? 'compose' : 'targets')}
          closePane={closePane}
          toggleMic={toggleMic}
        />
        <div
          ref={panel}
          inert={!state.expanded}
          className="dive-panel dive-no-drag scrollbar-sleek overflow-y-auto"
        >
          {state.pendingApproval ? (
            <div className="dive-pane-enter pt-2">
              <DiveApprovalCard
                approval={state.pendingApproval}
                onApprove={(id) => void window.api.skydive?.approvePending(id, 'click')}
                onReject={(id) => void window.api.skydive?.rejectPending(id)}
              />
            </div>
          ) : state.pendingForegroundUpgrade ? (
            <DiveForegroundCard
              upgrade={state.pendingForegroundUpgrade}
              onConfirm={(id) => void window.api.skydive?.confirmForegroundUpgrade(id)}
              onDismiss={(id) => void window.api.skydive?.dismissForegroundUpgrade(id)}
            />
          ) : isWorking ? (
            <div className="dive-pane-enter px-3.5 pt-2.5 pb-3.5 text-sm" role="status">
              <p className="truncate font-medium text-foreground">{state.liveTranscript}</p>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary" />
                <span className="wrap-anywhere">{state.statusMessage}</span>
              </div>
              {state.askAnswer && (
                <div className="mt-2">
                  <DiveAnswerCard
                    answer={state.askAnswer}
                    onHandoff={handleHandoff}
                    onDismiss={() => void window.api.skydive?.clearAnswer()}
                  />
                </div>
              )}
              <DiveStepTraceList steps={state.stepTrace} />
            </div>
          ) : showPane === 'targets' ? (
            <DiveTargetPickerPane
              pinnedTarget={state.pinnedTarget}
              onSelect={(target) => void window.api.skydive?.pinTarget(target)}
              onClose={closePane}
            />
          ) : showPane === 'models' ? (
            <DiveFastModelPanel
              status={state.fastModel}
              providers={providers}
              probing={probing}
              refresh={refresh}
              onClose={closePane}
            />
          ) : showPane === 'history' ? (
            <DiveHistoryPane
              entries={state.recentAudit}
              onClear={() => {
                void window.api.skydive?.clearAudit()
                closePane()
              }}
            />
          ) : (
            <DiveComposeForm
              state={state}
              draft={draft}
              setDraft={setDraft}
              inputRef={input}
              providers={providers}
              voiceListening={voice.listening}
              voiceError={voiceError}
              onSubmit={(text) => void submitPrompt(text)}
              onHandoff={handleHandoff}
              onToggleMic={toggleMic}
              onOpenModels={() => setPane('models')}
              onOpenHistory={() => setPane('history')}
            />
          )}
        </div>
      </div>
    </div>
  )
}
