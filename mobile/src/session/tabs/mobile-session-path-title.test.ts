import { describe, expect, it } from 'vitest'
import { isPathTitle } from './mobile-session-tab-rows'

describe('isPathTitle', () => {
  it('treats paths as paths, so their tail stays visible', () => {
    expect(isPathTitle('~/projects/lany')).toBe(true)
    expect(isPathTitle('/Users/me/My Folder/app')).toBe(true)
    expect(isPathTitle('./src/index.ts')).toBe(true)
    expect(isPathTitle('C:\\Users\\me')).toBe(true)
    expect(isPathTitle('src/session/tabs')).toBe(true)
  })

  it('keeps the head of page titles that merely contain a slash', () => {
    expect(isPathTitle('Pull Request #66393 · LanyXiaosheng/lany-multi-agent-desktop')).toBe(false)
    expect(isPathTitle('lany')).toBe(false)
  })
})
