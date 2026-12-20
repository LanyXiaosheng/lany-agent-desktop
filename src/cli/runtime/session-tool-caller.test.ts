import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { adoptSessionToolCaller } from './session-tool-caller'

// A shared tool process keeps the identity of whichever chat started it.
const inherited = () => ({
  LANY_AGENT_SESSION_TOOL_TOKEN: 'token-b',
  LANY_AGENT_SESSION_ID: 'chat-a',
  LANY_TERMINAL_HANDLE: 'term_a',
  LANY_BOT_TOOLS_TOKEN: 'bot-a-secret'
})

describe('adoptSessionToolCaller', () => {
  it("takes the host's identity for the token, never the inherited one", async () => {
    const env: NodeJS.ProcessEnv = inherited()
    await adoptSessionToolCaller(env, async (token) =>
      token === 'token-b' ? { env: { LANY_AGENT_SESSION_ID: 'chat-b' } } : { env: null }
    )
    expect(env).toEqual({
      LANY_AGENT_SESSION_TOOL_TOKEN: 'token-b',
      LANY_AGENT_SESSION_ID: 'chat-b'
    })
  })

  it('runs nothing when the host names no one or cannot answer', async () => {
    for (const answer of [
      async () => ({ env: null }),
      async () => {
        throw new Error('runtime_unavailable')
      }
    ]) {
      const env: NodeJS.ProcessEnv = inherited()
      await expect(adoptSessionToolCaller(env, answer)).rejects.toThrow(/ran nothing/)
      expect(env).toEqual({ LANY_AGENT_SESSION_TOOL_TOKEN: 'token-b' })
    }
  })

  it("refuses a bot's tool whose token never arrived, and only a bot's", async () => {
    const home = await mkdtemp(join(tmpdir(), 'lany-tool-caller-'))
    try {
      await mkdir(join(home, 'lany-sessions'))
      await writeFile(
        join(home, 'lany-sessions', 'local-bot.json'),
        JSON.stringify({ lanyBot: '1' })
      )
      await writeFile(join(home, 'lany-sessions', 'local-chat.json'), JSON.stringify({}))
      const noTrade = async () => {
        throw new Error('no token to trade')
      }
      await expect(
        adoptSessionToolCaller({ HERMES_HOME: home, HERMES_SESSION_ID: 'local-bot' }, noTrade)
      ).rejects.toThrow(/ran nothing/)
      // A delegated subagent's tool runs under its own session id, beside its chat's.
      await expect(
        adoptSessionToolCaller(
          { HERMES_HOME: home, HERMES_SESSION_ID: 'child', HERMES_SESSION_CHAT_ID: 'local-bot' },
          noTrade
        )
      ).rejects.toThrow(/ran nothing/)
      await expect(
        adoptSessionToolCaller({ HERMES_HOME: home, HERMES_SESSION_ID: 'local-chat' }, noTrade)
      ).resolves.toBeUndefined()
    } finally {
      await rm(home, { recursive: true, force: true })
    }
  })

  it('applies CLI routing env from the matching session file before trading the token', async () => {
    const home = await mkdtemp(join(tmpdir(), 'lany-tool-caller-'))
    try {
      await mkdir(join(home, 'lany-sessions'))
      await writeFile(
        join(home, 'lany-sessions', 'local-b.json'),
        JSON.stringify({
          LANY_AGENT_SESSION_TOOL_TOKEN: 'token-b',
          LANY_USER_DATA_PATH: '/lany-b',
          LANY_STRUCTURED_SESSION: '1',
          LANY_ENVIRONMENT: '',
          LANY_PAIRING_CODE: null,
          LANY_RUNTIME_SOURCE_ID: 'src-b',
          LANY_RUNTIME_SOURCE_INCARNATION: 'inc-b',
          LANY_RUNTIME_SOURCE_PROFILE_PATH: '/lany-b',
          UNRELATED_KEY: 'ignored'
        })
      )
      const env: NodeJS.ProcessEnv = {
        ...inherited(),
        HERMES_HOME: home,
        HERMES_SESSION_ID: 'local-b',
        LANY_USER_DATA_PATH: '/stale-gateway',
        LANY_ENVIRONMENT: 'stale-remote',
        LANY_PAIRING_CODE: 'stale-pair',
        LANY_RUNTIME_SOURCE_ID: 'stale-src'
      }
      let seenDuringTrade: Record<string, string | undefined> | undefined
      await adoptSessionToolCaller(env, async (token) => {
        seenDuringTrade = {
          LANY_USER_DATA_PATH: env.LANY_USER_DATA_PATH,
          LANY_ENVIRONMENT: env.LANY_ENVIRONMENT,
          LANY_PAIRING_CODE: env.LANY_PAIRING_CODE,
          LANY_RUNTIME_SOURCE_ID: env.LANY_RUNTIME_SOURCE_ID,
          LANY_AGENT_SESSION_ID: env.LANY_AGENT_SESSION_ID
        }
        return token === 'token-b' ? { env: { LANY_AGENT_SESSION_ID: 'chat-b' } } : { env: null }
      })
      expect(seenDuringTrade).toEqual({
        LANY_USER_DATA_PATH: '/lany-b',
        LANY_ENVIRONMENT: '',
        LANY_PAIRING_CODE: undefined,
        LANY_RUNTIME_SOURCE_ID: 'src-b',
        LANY_AGENT_SESSION_ID: undefined
      })
      expect(env).toMatchObject({
        LANY_AGENT_SESSION_TOOL_TOKEN: 'token-b',
        LANY_AGENT_SESSION_ID: 'chat-b',
        LANY_USER_DATA_PATH: '/lany-b',
        LANY_STRUCTURED_SESSION: '1',
        LANY_ENVIRONMENT: '',
        LANY_RUNTIME_SOURCE_ID: 'src-b',
        LANY_RUNTIME_SOURCE_INCARNATION: 'inc-b',
        LANY_RUNTIME_SOURCE_PROFILE_PATH: '/lany-b'
      })
      expect(env.LANY_PAIRING_CODE).toBeUndefined()
      expect(env.UNRELATED_KEY).toBeUndefined()
    } finally {
      await rm(home, { recursive: true, force: true })
    }
  })

  it('adopts Antigravity file tokens only under LANY_SHARED_TOOL_PROCESS_PROVIDER=antigravity and fails closed on missing or unreadable files', async () => {
    const appDataDir = await mkdtemp(join(tmpdir(), 'lany-agy-caller-'))
    const lockedFile = join(appDataDir, 'lany-sessions', 'conv-sandboxed.json')
    try {
      await mkdir(join(appDataDir, 'lany-sessions'))
      await writeFile(
        join(appDataDir, 'lany-sessions', 'conv-1.json'),
        JSON.stringify({
          LANY_AGENT_SESSION_TOOL_TOKEN: 'agy-token-1',
          LANY_USER_DATA_PATH: '/lany-agy',
          LANY_STRUCTURED_SESSION: '1'
        })
      )
      await writeFile(
        join(appDataDir, 'lany-sessions', 'conv-bot-closed.json'),
        JSON.stringify({ lanyBot: '1' })
      )
      await writeFile(lockedFile, JSON.stringify({ LANY_AGENT_SESSION_TOOL_TOKEN: 'locked' }))

      // Inside a shared Antigravity server: reads token from file and trades it.
      const sharedEnv: NodeJS.ProcessEnv = {
        LANY_SHARED_TOOL_PROCESS_PROVIDER: 'antigravity',
        LANY_STRUCTURED_SESSION: '1',
        ANTIGRAVITY_APP_DATA_DIR: appDataDir,
        ANTIGRAVITY_CONVERSATION_ID: 'conv-1',
        LANY_AGENT_SESSION_ID: 'stale-other-chat'
      }
      await adoptSessionToolCaller(sharedEnv, async (token) =>
        token === 'agy-token-1' ? { env: { LANY_AGENT_SESSION_ID: 'agy-chat-1' } } : { env: null }
      )
      expect(sharedEnv.LANY_AGENT_SESSION_ID).toBe('agy-chat-1')
      expect(sharedEnv.LANY_USER_DATA_PATH).toBe('/lany-agy')

      // Standalone terminal or nested non-Antigravity structured session ignores Antigravity's file.
      for (const extra of [{}, { LANY_STRUCTURED_SESSION: '1' }]) {
        const env: NodeJS.ProcessEnv = {
          ...extra,
          ANTIGRAVITY_APP_DATA_DIR: appDataDir,
          ANTIGRAVITY_CONVERSATION_ID: 'conv-1'
        }
        let traded = false
        await adoptSessionToolCaller(env, async () => {
          traded = true
          return { env: null }
        })
        expect(traded).toBe(false)
      }

      // Under LANY_SHARED_TOOL_PROCESS_PROVIDER=antigravity: missing id, absent file, and closed-bot
      // sentinel ALL fail closed (never falling through as CLI owner).
      const noTrade = async () => ({ env: null })
      await expect(
        adoptSessionToolCaller(
          {
            LANY_SHARED_TOOL_PROCESS_PROVIDER: 'antigravity',
            ANTIGRAVITY_APP_DATA_DIR: appDataDir
          },
          noTrade
        )
      ).rejects.toThrow(/ran nothing/)
      await expect(
        adoptSessionToolCaller(
          {
            LANY_SHARED_TOOL_PROCESS_PROVIDER: 'antigravity',
            ANTIGRAVITY_APP_DATA_DIR: appDataDir,
            ANTIGRAVITY_CONVERSATION_ID: 'conv-absent'
          },
          noTrade
        )
      ).rejects.toThrow(/ran nothing/)
      await expect(
        adoptSessionToolCaller(
          {
            LANY_SHARED_TOOL_PROCESS_PROVIDER: 'antigravity',
            ANTIGRAVITY_APP_DATA_DIR: appDataDir,
            ANTIGRAVITY_CONVERSATION_ID: 'conv-bot-closed'
          },
          noTrade
        )
      ).rejects.toThrow(/ran nothing/)

      // Simulating macOS Seatbelt sandbox blocking reads (EACCES): must fail closed, never become owner.
      if (process.platform !== 'win32' && process.getuid?.() !== 0) {
        await chmod(lockedFile, 0o000)
        await expect(
          adoptSessionToolCaller(
            {
              LANY_SHARED_TOOL_PROCESS_PROVIDER: 'antigravity',
              ANTIGRAVITY_APP_DATA_DIR: appDataDir,
              ANTIGRAVITY_CONVERSATION_ID: 'conv-sandboxed'
            },
            noTrade
          )
        ).rejects.toThrow(/BypassSandbox: true/)
      }
    } finally {
      await chmod(lockedFile, 0o600).catch(() => undefined)
      await rm(appDataDir, { recursive: true, force: true })
    }
  })

  it('preserves LANY_CLI_COMMAND under the packaged Windows launcher even when published as a path or null', async () => {
    const appDataDir = await mkdtemp(join(tmpdir(), 'lany-win-launcher-'))
    try {
      await mkdir(join(appDataDir, 'lany-sessions'))
      for (const [id, publishedCommand] of [
        ['conv-path', 'C:\\Users\\alice\\AppData\\Local\\Programs\\lany\\resources\\bin\\lany.exe'],
        ['conv-null', null]
      ] as const) {
        await writeFile(
          join(appDataDir, 'lany-sessions', `${id}.json`),
          JSON.stringify({
            LANY_AGENT_SESSION_TOOL_TOKEN: `tok-${id}`,
            LANY_USER_DATA_PATH: '/lany-win',
            LANY_CLI_COMMAND: publishedCommand
          })
        )
        const env: NodeJS.ProcessEnv = {
          LANY_SHARED_TOOL_PROCESS_PROVIDER: 'antigravity',
          ANTIGRAVITY_APP_DATA_DIR: appDataDir,
          ANTIGRAVITY_CONVERSATION_ID: id,
          LANY_WINDOWS_PACKAGED_CLI_LAUNCHER: '1',
          LANY_CLI_COMMAND: 'lany'
        }
        await adoptSessionToolCaller(env, async () => ({ env: { LANY_AGENT_SESSION_ID: id } }))
        expect(env.LANY_CLI_COMMAND).toBe('lany')
        expect(env.LANY_USER_DATA_PATH).toBe('/lany-win')
      }
    } finally {
      await rm(appDataDir, { recursive: true, force: true })
    }
  })
})
