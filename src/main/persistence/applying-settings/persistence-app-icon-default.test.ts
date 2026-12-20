import {
  closeTestStores,
  createStore,
  readPersistedState,
  testState,
  writeDataFile
} from '../persistence-test-harness'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { rmSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { getDefaultPersistedState } from '../../../shared/lany-profiles/constants'

vi.mock('electron', () => ({
  app: { getPath: () => testState.dir },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (plaintext: string) => Buffer.from(plaintext, 'utf-8'),
    decryptString: (ciphertext: Buffer) => ciphertext.toString('utf-8')
  }
}))

vi.mock('../../telemetry/client', () => ({ track: vi.fn() }))

// Pre-flip profiles persisted 'classic' as the default, so the saved value alone cannot prove a choice.
function writeProfileSettings(settings: Record<string, unknown>): void {
  const defaults = getDefaultPersistedState(testState.dir)
  const { appIconDefaultMigrated: _guard, ...rest } = defaults.settings
  writeDataFile({ ...defaults, settings: { ...rest, ...settings } })
}

describe('app icon default flip', () => {
  beforeEach(() => {
    testState.dir = mkdtempSync(join(tmpdir(), 'lany-app-icon-default-'))
  })

  afterEach(async () => {
    await closeTestStores()
    rmSync(testState.dir, { recursive: true, force: true })
  })

  it('is the light icon for a fresh profile', async () => {
    const store = createStore()
    expect(store.getSettings().appIcon).toBe('watercolor')
  })

  it('flips a pre-flip saved classic once and persists the guard', async () => {
    writeProfileSettings({ appIcon: 'classic' })
    const store = createStore()
    expect(store.getSettings().appIcon).toBe('watercolor')
    await store.flushPendingOrThrowAsync()
    expect(readPersistedState().settings).toMatchObject({
      appIcon: 'watercolor',
      appIconDefaultMigrated: true
    })
  })

  it('keeps a classic pick made after the flip across restarts', async () => {
    writeProfileSettings({ appIcon: 'classic' })
    const first = createStore()
    first.updateSettings({ appIcon: 'classic' })
    await first.flushPendingOrThrowAsync()
    await closeTestStores()

    const second = createStore()
    expect(second.getSettings().appIcon).toBe('classic')
  })

  it('keeps a saved classic once the guard is stamped', async () => {
    writeProfileSettings({ appIcon: 'classic', appIconDefaultMigrated: true })
    const store = createStore()
    expect(store.getSettings().appIcon).toBe('classic')
  })

  it('stamps the guard on any explicit write', async () => {
    writeProfileSettings({ appIcon: 'blue' })
    const store = createStore()
    store.updateSettings({ appIcon: 'blue' })
    expect(store.getSettings()).toMatchObject({
      appIcon: 'blue',
      appIconDefaultMigrated: true
    })
  })
})
