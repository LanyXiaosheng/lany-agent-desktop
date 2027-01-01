import type { NativeChatNoticeTone } from '../../../../../../src/shared/native-chat/transcript/notices/native-chat-notice'

export type CompactNoticeSummary = {
  /** Concise single-line headline for the collapsed notice capsule. */
  headline: string
  /** True when the original message was shortened or multi-line and should be readable in Details. */
  collapsible: boolean
}

const COMPACT_MAX_CHARS = 52

function firstMeaningfulLine(text: string): string {
  for (const rawLine of text.split(/\r?\n/u)) {
    const line = rawLine.trim()
    if (line) {
      return line
    }
  }
  return text.trim()
}

/**
 * Distill verbose CLI warnings (e.g. Codex config.toml / experimental feature banners)
 * and verbose API error wrappers into a clean one-line mobile headline, preserving
 * full text inside the collapsible Details drawer.
 */
export function summarizeChatNotice(
  rawText: string,
  tone: NativeChatNoticeTone
): CompactNoticeSummary {
  const trimmed = rawText.trim()
  if (!trimmed) {
    return { headline: '', collapsible: false }
  }

  const codexIgnored = trimmed.match(/Codex is ignoring (\d+) unrecognized configuration setting/iu)
  if (codexIgnored) {
    return {
      headline: `Codex 配置提示 · 忽略了 ${codexIgnored[1]} 项未识别配置`,
      collapsible: true
    }
  }

  const underDev = trimmed.match(/Under-development features enabled:\s*([^.\n]+)/iu)
  if (underDev) {
    return {
      headline: `实验特性提示 · ${underDev[1].trim()}`,
      collapsible: true
    }
  }

  const rejectedWithCode = trimmed.match(
    /API Error:\s*Request rejected \((\d{3})\)\s*·?\s*(.+)?/isu
  )
  if (rejectedWithCode) {
    const code = rejectedWithCode[1]
    const rawBody = firstMeaningfulLine(rejectedWithCode[2] ?? '')
    const conciseBody = /额度已用尽|credit package|insufficient.*quota/iu.test(rawBody)
      ? '额度已用尽'
      : /rate limit|quota/iu.test(rawBody)
        ? '请求频率超限'
        : rawBody.replace(/\.$/u, '')
    return {
      headline: conciseBody ? `API ${code} · ${conciseBody}` : `API ${code} · 请求被拒绝`,
      collapsible: true
    }
  }

  const couldntFinish = trimmed.match(
    /^([A-Za-z]+)\s+couldn['’]t finish this response\.?\s*(?:Open Details.*)?$/isu
  )
  if (couldntFinish) {
    return {
      headline: `${couldntFinish[1]} 响应中断`,
      collapsible: true
    }
  }

  const apiWrapped = trimmed.match(
    /(?:couldn['’]t finish this response:\s*)?API Error:\s*(\d{3})?\s*(.+)/isu
  )
  if (apiWrapped) {
    const code = apiWrapped[1]?.trim()
    const body = firstMeaningfulLine(apiWrapped[2] ?? '').replace(/\.$/u, '')
    const prefix = code ? `API ${code}` : 'API 错误'
    return {
      headline: body ? `${prefix} · ${body}` : prefix,
      collapsible: true
    }
  }

  const singleLine = firstMeaningfulLine(trimmed)
  const isMultiLine = /\r?\n/u.test(trimmed)
  if (isMultiLine || singleLine.length > COMPACT_MAX_CHARS) {
    const short =
      singleLine.length > COMPACT_MAX_CHARS
        ? `${singleLine.slice(0, COMPACT_MAX_CHARS - 1).trimEnd()}…`
        : singleLine
    return { headline: short, collapsible: true }
  }

  return {
    headline: singleLine,
    collapsible: tone === 'error' && singleLine.length > 36
  }
}
