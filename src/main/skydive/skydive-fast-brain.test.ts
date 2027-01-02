import { describe, expect, it, vi } from 'vitest'
import { parseFastBrainJson, parseFastBrainToolCall } from './skydive-fast-brain-parser'
import { resolveMacAppName } from './skydive-macos-bridge'
import { isLoopbackUrl } from './skydive-magpie'
import {
  resolveElementScreenRect,
  resolveNormalizedScreenBox,
  resolveNormalizedWindowPoint
} from './skydive-target-resolver'
import { SkydiveTakeoverMonitor } from './skydive-takeover-monitor'

describe('skydive FastBrain JSON & tool-call parser', () => {
  it('parses fenced guide, click, doubleClick, rightClick, pasteText, setValue, drag, and wait responses', () => {
    expect(
      parseFastBrainJson(
        '```json\n{"action":"guide","elementIndex":12,"normBox":[100,200,300,260],"label":"设置","reason":"右上角齿轮按钮"}\n```'
      )
    ).toEqual({
      action: 'guide',
      elementIndex: 12,
      normBox: [100, 200, 300, 260],
      label: '设置',
      reason: '右上角齿轮按钮'
    })

    expect(
      parseFastBrainJson(
        '{"action":"doubleClick","normX":500,"normY":250,"label":"文件","reason":"双击打开"}'
      )
    ).toEqual({
      action: 'click',
      elementIndex: undefined,
      normX: 500,
      normY: 250,
      x: undefined,
      y: undefined,
      clickCount: 2,
      label: '文件',
      reason: '双击打开'
    })

    expect(
      parseFastBrainToolCall(
        'pasteText',
        JSON.stringify({ elementIndex: 4, text: '你好世界', label: '搜索框', reason: '粘贴中文' })
      )
    ).toEqual({
      action: 'pasteText',
      elementIndex: 4,
      text: '你好世界',
      label: '搜索框',
      reason: '粘贴中文'
    })

    expect(
      parseFastBrainJson(
        '{"action":"setValue","elementIndex":9,"value":"hello","label":"输入框","reason":"直接设值"}'
      )
    ).toEqual({
      action: 'setValue',
      elementIndex: 9,
      value: 'hello',
      label: '输入框',
      reason: '直接设值'
    })

    expect(parseFastBrainJson('{"action":"wait","ms":900,"reason":"等待加载"}')).toEqual({
      action: 'wait',
      ms: 900,
      reason: '等待加载'
    })
  })

  it('maps elementFrames and [0..1000] normalized coordinates accurately onto screen space', () => {
    const win = { x: 100, y: 50, width: 1000, height: 800 }
    expect(resolveElementScreenRect(win, { '7': [40, 60, 120, 32] }, 7)).toEqual({
      x: 140,
      y: 110,
      width: 120,
      height: 32
    })
    expect(resolveNormalizedWindowPoint(win, 500, 250)).toEqual({
      localX: 500,
      localY: 200,
      screenX: 600,
      screenY: 250
    })
    expect(resolveNormalizedScreenBox(win, [100, 250, 300, 500])).toEqual({
      x: 200,
      y: 250,
      width: 200,
      height: 200
    })
  })

  it('normalizes macOS Chinese app aliases and detects loopback gateways', () => {
    if (process.platform === 'darwin') {
      expect(resolveMacAppName('计算器')).toBe('Calculator')
      expect(resolveMacAppName('访达')).toBe('Finder')
      expect(resolveMacAppName('微信')).toBe('WeChat')
      expect(resolveMacAppName('Safari')).toBe('Safari')
    }
    expect(isLoopbackUrl('http://127.0.0.1:3425/v1')).toBe(true)
    expect(isLoopbackUrl('http://localhost:11434/v1')).toBe(true)
    expect(isLoopbackUrl('https://api.deepseek.com/v1')).toBe(false)
  })

  it('returns null on malformed or unknown action payloads', () => {
    expect(parseFastBrainJson('not json at all')).toBeNull()
    expect(parseFastBrainJson('{"action":"unknown_op"}')).toBeNull()
  })
})

describe('SkydiveTakeoverMonitor synthetic input guard', () => {
  it('ignores AI-initiated pointer moves inside runWithSyntheticInputGuard and triggers on real user movement', async () => {
    vi.useFakeTimers()
    let cursor = { x: 100, y: 100 }
    const onTakeover = vi.fn()
    const monitor = new SkydiveTakeoverMonitor({
      cursorDeltaPx: 24,
      pollIntervalMs: 10,
      syntheticSettleMs: 100,
      requiredConsecutiveHits: 2,
      readCursor: () => cursor,
      onTakeover
    })

    monitor.arm({ watchCursor: true })
    await monitor.runWithSyntheticInputGuard(async () => {
      cursor = { x: 600, y: 400 }
      vi.advanceTimersByTime(40)
      cursor = { x: 820, y: 520 }
      vi.advanceTimersByTime(40)
    })
    // Settle window still suppresses residual OS pointer updates.
    cursor = { x: 860, y: 520 }
    vi.advanceTimersByTime(80)
    expect(onTakeover).not.toHaveBeenCalled()

    // After settle window expires, 2 consecutive human moves trigger takeover.
    vi.advanceTimersByTime(50)
    cursor = { x: 920, y: 520 }
    vi.advanceTimersByTime(15)
    expect(onTakeover).not.toHaveBeenCalled()
    cursor = { x: 980, y: 520 }
    vi.advanceTimersByTime(15)
    expect(onTakeover).toHaveBeenCalledWith('mouse')

    monitor.disarm()
    vi.useRealTimers()
  })
})
