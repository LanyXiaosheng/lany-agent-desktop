import { describe, expect, it } from 'vitest'
import { summarizeChatNotice } from './mobile-native-chat-notice-summary'

describe('summarizeChatNotice', () => {
  it('condenses verbose Codex config and experimental feature warnings into one line', () => {
    expect(
      summarizeChatNotice(
        'Codex is ignoring 2 unrecognized configuration settings. Check for typos or deprecated settings.\nuser (/Users/foo/.codex/config.toml): `network_access` is ignored.',
        'warning'
      )
    ).toEqual({
      headline: 'Codex 配置提示 · 忽略了 2 项未识别配置',
      collapsible: true
    })

    expect(
      summarizeChatNotice(
        'Under-development features enabled: chronicle. Under-development features are incomplete and may behave unpredictably.',
        'warning'
      )
    ).toEqual({
      headline: '实验特性提示 · chronicle',
      collapsible: true
    })
  })

  it('strips verbose API error prefixes while keeping the actionable status and reason', () => {
    expect(
      summarizeChatNotice(
        "Claude couldn't finish this response: API Error: 403 秒悟Meoo: 项目不存在或未处于可用状态.",
        'error'
      )
    ).toEqual({
      headline: 'API 403 · 秒悟Meoo: 项目不存在或未处于可用状态',
      collapsible: true
    })

    expect(
      summarizeChatNotice(
        'API Error: Request rejected (429) · LiveKit: LLM token/min rate limit exceeded, category: MaxConcurrentGatewayLLMTpm',
        'error'
      )
    ).toEqual({
      headline: 'API 429 · 请求频率超限',
      collapsible: true
    })

    expect(
      summarizeChatNotice(
        'API Error: Request rejected (429) · WorkBuddy: 额度已用尽，请访问以下链接，购买加量包',
        'error'
      )
    ).toEqual({
      headline: 'API 429 · 额度已用尽',
      collapsible: true
    })

    expect(
      summarizeChatNotice(
        "Codex couldn't finish this response.\nOpen Details for more information.",
        'error'
      )
    ).toEqual({
      headline: 'Codex 响应中断',
      collapsible: true
    })
  })

  it('keeps short notices uncollapsed and collapses long multi-line notices', () => {
    expect(summarizeChatNotice('已中断', 'notice')).toEqual({
      headline: '已中断',
      collapsible: false
    })

    const multi = summarizeChatNotice('第一行错误概要\n第二行详细堆栈信息', 'error')
    expect(multi.headline).toBe('第一行错误概要')
    expect(multi.collapsible).toBe(true)
  })
})
