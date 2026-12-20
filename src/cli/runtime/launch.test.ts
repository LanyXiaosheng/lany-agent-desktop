import type * as ChildProcess from 'node:child_process'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const spawnMock = vi.hoisted(() =>
  vi.fn((_command: string, _args: string[], _options: { env?: NodeJS.ProcessEnv }) => ({
    once: vi.fn(),
    unref: vi.fn()
  }))
)
vi.mock('node:child_process', async (importOriginal) => ({
  ...(await importOriginal<typeof ChildProcess>()),
  spawn: spawnMock
}))

import { launchLanyApp } from './launch'

describe('launchLanyApp', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    spawnMock.mockClear()
  })

  it('keeps the WSL bridge caller context out of the app and its terminals', () => {
    vi.stubEnv('LANY_OPEN_COMMAND', '')
    vi.stubEnv('LANY_APP_EXECUTABLE', '/opt/lany/lany')
    vi.stubEnv('LANY_USER_DATA_PATH', '/tmp/lany-launch-test-profile')
    vi.stubEnv('LANY_CLI_CWD', '/home/me/repo')
    vi.stubEnv('LANY_CLI_WSL_DISTRO', 'Ubuntu')

    launchLanyApp()

    expect(spawnMock).toHaveBeenCalledTimes(1)
    const { env } = spawnMock.mock.calls[0][2]
    expect(env).not.toHaveProperty('LANY_CLI_CWD')
    expect(env).not.toHaveProperty('LANY_CLI_WSL_DISTRO')
    expect(env?.LANY_USER_DATA_PATH).toBe(resolve('/tmp/lany-launch-test-profile'))
  })
})
