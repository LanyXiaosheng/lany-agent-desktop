import { useEffect } from 'react'
import { toast } from 'sonner'
import type { DiveHandoffPayload } from '../../../../shared/skydive/skydive-types'
import {
  nativeChatComposerDestinationIn,
  nativeChatPrimaryComposerDestinationIn
} from '../native-chat/composer/focus/native-chat-composer-destination'

function formatHandoffPrompt(payload: DiveHandoffPayload): string {
  const sections: string[] = [payload.prompt.trim()]
  const sourceLabel = payload.windowTitle
    ? `${payload.targetApp} · ${payload.windowTitle}`
    : payload.targetApp
  sections.push(`> 来源窗口：${sourceLabel}`)
  if (payload.answerContext?.trim()) {
    sections.push(`> Dive 初步观察：\n${payload.answerContext.trim().slice(0, 800)}`)
  }
  if (payload.axSummary.trim()) {
    sections.push(['```text', payload.axSummary.trim().slice(0, 1400), '```'].join('\n'))
  }
  return sections.join('\n\n')
}

async function dataUrlToPngOrBlob(dataUrl: string): Promise<Blob | null> {
  try {
    const response = await fetch(dataUrl)
    return await response.blob()
  } catch {
    return null
  }
}

/**
 * Root-mounted listener in the main Lany Agent window that receives Lany Dive handoffs
 * (including screenshot attachment + window context) and prefills the active Native Chat composer.
 */
export function SkydiveHandoffHost(): null {
  useEffect(() => {
    const skydive = window.api?.skydive
    if (!skydive) {
      return
    }
    return skydive.onHandoffReceived((payload) => {
      void deliverDiveHandoffToComposer(payload)
    })
  }, [])

  return null
}

async function deliverDiveHandoffToComposer(payload: DiveHandoffPayload): Promise<void> {
  const formatted = formatHandoffPrompt(payload)
  const target =
    nativeChatPrimaryComposerDestinationIn(document.body) ??
    nativeChatComposerDestinationIn(document.body)

  if (!target || !target.handle.acceptsText()) {
    await navigator.clipboard?.writeText(formatted).catch(() => undefined)
    toast.info(`收到 Lany Dive 派单（${payload.targetApp}）`, {
      description: '当前页面未打开聊天输入框，已复制上下文到剪贴板，切到任意对话粘贴即可。'
    })
    return
  }

  let attachedImage = false
  if (payload.screenshotDataUrl && target.handle.attachGeneratedImage) {
    const blob = await dataUrlToPngOrBlob(payload.screenshotDataUrl)
    if (blob) {
      const ext = blob.type.includes('png') ? 'png' : 'jpg'
      const safeApp = payload.targetApp.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 24) || 'screen'
      const id = await target.handle
        .attachGeneratedImage(blob, { fileName: `lany-dive-${safeApp}.${ext}` })
        .catch(() => null)
      attachedImage = Boolean(id)
    }
  }

  target.handle.appendText(formatted, { glow: true })
  target.handle.focus({ caretAtEnd: true, glow: true })

  toast.success(
    attachedImage
      ? `已带图预填到输入框（${payload.targetApp}）`
      : `已预填到输入框（${payload.targetApp}）`,
    {
      description: '确认无误后按 Enter 即可发送给当前 Agent。'
    }
  )
}
