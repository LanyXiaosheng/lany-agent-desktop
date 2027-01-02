import { useCallback, useEffect, useRef, useState } from 'react'
import { useAudioCapture } from '@/components/dictation/use-audio-capture'
import type { DictationMeterState } from '../../../../shared/speech/dictation/dictation-audio-meter'

type VoiceInputOptions = {
  onPartial: (text: string) => void
  onFinal: (text: string) => void
  onError: (message: string) => void
}

type VoiceInputHandle = {
  listening: boolean
  audioLevel: number
  start: () => Promise<void>
  stop: () => Promise<void>
}

const SESSION_PREFIX = 'lany-dive-'

/**
 * Reuses Lany Agent's AudioWorklet capture (`useAudioCapture`) and native speech pipeline
 * (`window.api.speech`), supporting both local offline Whisper and configured cloud Whisper.
 */
export function useDiveVoiceInput(options: VoiceInputOptions): VoiceInputHandle {
  const [listening, setListening] = useState(false)
  const [audioLevel, setAudioLevel] = useState(0)
  const sessionIdRef = useRef<string | null>(null)
  const optionsRef = useRef(options)
  optionsRef.current = options

  const publishMeter = useCallback((meter: DictationMeterState) => {
    setAudioLevel(Math.max(0, Math.min(1, meter.level)))
  }, [])

  const capture = useAudioCapture(publishMeter)

  useEffect(() => {
    const speech = window.api?.speech
    if (!speech) {
      return
    }
    const offPartial = speech.onPartialTranscript((event) => {
      if (event.sessionId && event.sessionId !== sessionIdRef.current) {
        return
      }
      const next = (event.text ?? '').trim()
      if (next) {
        optionsRef.current.onPartial(next)
      }
    })
    const offFinal = speech.onFinalTranscript((event) => {
      if (event.sessionId && event.sessionId !== sessionIdRef.current) {
        return
      }
      const next = (event.text ?? '').trim()
      if (next) {
        optionsRef.current.onFinal(next)
      }
    })
    const offError = speech.onError((event) => {
      if (event.sessionId && event.sessionId !== sessionIdRef.current) {
        return
      }
      optionsRef.current.onError(event.error ?? '语音识别出错')
      capture.stop()
      sessionIdRef.current = null
      setListening(false)
      setAudioLevel(0)
    })
    return () => {
      offPartial()
      offFinal()
      offError()
    }
  }, [capture])

  const stop = useCallback(async (): Promise<void> => {
    const activeId = sessionIdRef.current
    sessionIdRef.current = null
    capture.stop()
    setListening(false)
    setAudioLevel(0)
    if (activeId && window.api?.speech) {
      try {
        await window.api.speech.stopDictation(activeId)
      } catch {
        // Ignore stop races.
      }
    }
    void window.api?.skydive?.setListening(false)
  }, [capture])

  const start = useCallback(async (): Promise<void> => {
    const speech = window.api?.speech
    if (!speech) {
      optionsRef.current.onError('当前环境不支持桌面语音服务，请直接输入文字指令')
      return
    }
    try {
      const states = await speech.getModelStates()
      const ready = states.find((item) => item.status === 'ready')
      if (!ready) {
        optionsRef.current.onError(
          '尚未就绪语音模型：请在「设置 → 语音」下载本地模型或配置云端转写密钥'
        )
        return
      }
      const sessionId = `${SESSION_PREFIX}${Date.now()}`
      sessionIdRef.current = sessionId
      await capture.start({
        sessionId,
        bufferAudio: true,
        onCaptureLost: () => {
          void stop()
          optionsRef.current.onError('麦克风输入已断开')
        }
      })
      await speech.startDictation(ready.id, undefined, sessionId)
      await capture.flushBufferedAudio()
      setListening(true)
      void window.api?.skydive?.setListening(true)
    } catch (error) {
      capture.stop()
      sessionIdRef.current = null
      setListening(false)
      setAudioLevel(0)
      optionsRef.current.onError(
        error instanceof Error ? error.message : '无法开启麦克风，请检查系统麦克风权限'
      )
    }
  }, [capture, stop])

  useEffect(() => {
    return () => {
      void stop()
    }
  }, [stop])

  return { listening, audioLevel, start, stop }
}
