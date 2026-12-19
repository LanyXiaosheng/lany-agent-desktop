import { describe, expect, it } from 'vitest'
import { migrateAppIconDefaultOnLoad } from './app-icon'

describe('migrateAppIconDefaultOnLoad', () => {
  it('flips a pre-marker classic default to the new default', () => {
    expect(migrateAppIconDefaultOnLoad({ appIcon: 'classic' })).toEqual({
      appIcon: 'watercolor',
      appIconDefaultMigrated: true
    })
  })

  it('keeps an explicit classic pick made after the flip', () => {
    expect(
      migrateAppIconDefaultOnLoad({ appIcon: 'classic', appIconDefaultMigrated: true })
    ).toEqual({ appIcon: 'classic', appIconDefaultMigrated: true })
  })

  it('leaves other saved choices alone', () => {
    expect(migrateAppIconDefaultOnLoad({ appIcon: 'blue' }).appIcon).toBe('blue')
    expect(migrateAppIconDefaultOnLoad({ appIcon: 'custom' }).appIcon).toBe('custom')
  })

  it('defaults a profile with no saved icon', () => {
    expect(migrateAppIconDefaultOnLoad(undefined)).toEqual({
      appIcon: 'watercolor',
      appIconDefaultMigrated: true
    })
  })
})
