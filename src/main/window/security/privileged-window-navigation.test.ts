import { describe, expect, it } from 'vitest'
import { normalizePrivilegedExternalUrl } from './privileged-window-navigation'

describe('normalizePrivilegedExternalUrl', () => {
  it('allows exact Lany Agent support mailto and safe http(s) URLs', () => {
    expect(normalizePrivilegedExternalUrl('mailto:lanyxiaosheng@gmail.com')).toBe(
      'mailto:lanyxiaosheng@gmail.com'
    )
    expect(normalizePrivilegedExternalUrl('  MAILTO:LanyXiaosheng@Gmail.com  ')).toBe(
      'MAILTO:LanyXiaosheng@Gmail.com'
    )
    expect(normalizePrivilegedExternalUrl('https://console.lanyxiaosheng.com')).toBe(
      'https://console.lanyxiaosheng.com/'
    )
  })

  it('rejects arbitrary mailto recipients, query headers, and non-http schemes', () => {
    expect(
      normalizePrivilegedExternalUrl('mailto:lanyxiaosheng@gmail.com?body=hello&attach=/etc/passwd')
    ).toBeNull()
    expect(
      normalizePrivilegedExternalUrl('mailto:lanyxiaosheng@gmail.com?bcc=attacker@example.com')
    ).toBeNull()
    expect(normalizePrivilegedExternalUrl('mailto:someone-else@example.com')).toBeNull()
    expect(
      normalizePrivilegedExternalUrl('mailto:lanyxiaosheng@gmail.com%0Abcc:attacker@example.com')
    ).toBeNull()
    expect(normalizePrivilegedExternalUrl('javascript:alert(1)')).toBeNull()
    expect(normalizePrivilegedExternalUrl('file:///etc/passwd')).toBeNull()
  })
})
