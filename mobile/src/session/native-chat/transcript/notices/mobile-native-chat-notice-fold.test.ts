import { describe, expect, it } from 'vitest'
import type { NativeChatMessage } from '../../../../../../src/shared/native-chat/native-chat-types'
import {
  foldConsecutiveChatNotices,
  getFoldedNoticeRepeatCount
} from './mobile-native-chat-notice-fold'

function makeNotice(
  id: string,
  text: string,
  tone: 'error' | 'warning' | 'notice' = 'error',
  timestamp = 1000
): NativeChatMessage {
  return {
    id,
    role: 'system',
    timestamp,
    source: 'transcript',
    blocks: [{ type: 'text', text, tone }]
  }
}

function makeUser(id: string, text: string): NativeChatMessage {
  return {
    id,
    role: 'user',
    timestamp: 2000,
    source: 'transcript',
    blocks: [{ type: 'text', text }]
  }
}

describe('foldConsecutiveChatNotices', () => {
  it('returns the exact same array reference when there are no consecutive duplicates', () => {
    const rows = [
      makeNotice('1', 'API Error: 403 project missing', 'error'),
      makeUser('2', 'retry'),
      makeNotice('3', 'API Error: 403 project missing', 'error')
    ]
    const result = foldConsecutiveChatNotices(rows)
    expect(result).toBe(rows)
    expect(getFoldedNoticeRepeatCount(result[0]!)).toBe(1)
  })

  it('folds consecutive identical error notices into one row with repeat count', () => {
    const rows = [
      makeNotice(
        'err-1',
        "Claude couldn't finish this response: API Error: 403 不可用",
        'error',
        10
      ),
      makeNotice(
        'err-2',
        "Claude couldn't finish this response: API Error: 403 不可用",
        'error',
        20
      ),
      makeNotice(
        'err-3',
        "Claude couldn't finish this response: API Error: 403 不可用",
        'error',
        30
      )
    ]
    const result = foldConsecutiveChatNotices(rows)
    expect(result).toHaveLength(1)
    expect(result[0]!.id).toBe('err-1')
    expect(result[0]!.timestamp).toBe(30)
    expect(getFoldedNoticeRepeatCount(result[0]!)).toBe(3)
  })

  it('folds consecutive Codex config warnings while keeping distinct warnings separate', () => {
    const rows = [
      makeNotice(
        'w-1',
        'Codex is ignoring 2 unrecognized configuration settings.\nfoo',
        'warning',
        10
      ),
      makeNotice(
        'w-2',
        'Codex is ignoring 2 unrecognized configuration settings.\nbar',
        'warning',
        20
      ),
      makeNotice('w-3', 'Under-development features enabled: chronicle.', 'warning', 30)
    ]
    const result = foldConsecutiveChatNotices(rows)
    expect(result).toHaveLength(2)
    expect(getFoldedNoticeRepeatCount(result[0]!)).toBe(2)
    expect(getFoldedNoticeRepeatCount(result[1]!)).toBe(1)
  })
})
