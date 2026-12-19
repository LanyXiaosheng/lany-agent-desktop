import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  closeTestStores,
  createStore,
  readPersistedState,
  testState,
  writeDataFile
} from './persistence-test-harness'
import { getDefaultPersistedState } from '../../shared/orca-profiles/constants'

vi.mock('electron', () => ({
  app: { getPath: () => testState.dir },
  safeStorage: { isEncryptionAvailable: () => false }
}))

function savedStateWithSidebarWidth(sidebarWidth: number, migrated?: boolean) {
  const state = getDefaultPersistedState(testState.dir)
  delete state.ui._sidebarWidthV4Migrated
  state.ui.sidebarWidth = sidebarWidth
  if (migrated !== undefined) {
    state.ui._sidebarWidthV4Migrated = migrated
  }
  return state
}

describe('default sidebar width migration', () => {
  beforeEach(() => {
    testState.dir = mkdtempSync(join(tmpdir(), 'orca-sidebar-width-migration-'))
  })

  afterEach(async () => {
    await closeTestStores()
    rmSync(testState.dir, { recursive: true, force: true })
  })

  it('migrates the former 280px default to 244px once and persists the marker', async () => {
    writeDataFile(savedStateWithSidebarWidth(280))
    const store = createStore()
    expect(store.getUI().sidebarWidth).toBe(244)
    await store.flushAsync()
    const persisted = readPersistedState()
    expect(persisted.ui.sidebarWidth).toBe(244)
    expect(persisted.ui._sidebarWidthV4Migrated).toBe(true)
  })

  it('keeps custom widths and deliberate 280px choices after the migration marker lands', async () => {
    writeDataFile(savedStateWithSidebarWidth(300))
    const customStore = createStore()
    expect(customStore.getUI().sidebarWidth).toBe(300)
    await customStore.flushAsync()
    const customPersisted = readPersistedState()
    expect(customPersisted.ui.sidebarWidth).toBe(300)
    expect(customPersisted.ui._sidebarWidthV4Migrated).toBe(true)
    await closeTestStores()

    writeDataFile({ ...customPersisted, ui: { ...customPersisted.ui, sidebarWidth: 280 } })
    const deliberateStore = createStore()
    expect(deliberateStore.getUI().sidebarWidth).toBe(280)
  })
})
