import { readFile, rm, stat, symlink, utimes, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { LANYD_MANAGED_ACTIVATION_ROOT_ENV } from '../../../shared/remote-runtime/serve-supervisor/lanyd-managed-launch-env'
import {
  consumeLanydStartupQualification,
  isQualifiableLanydSlot,
  lanydStartupQualificationKey,
  lanydStartupQualificationUnchangedBy,
  recordLanydStartupQualification
} from './lanyd-startup-qualification'
import { createQualifiableLanydSlot } from './testing/qualifiable-lanyd-slot-fixture'

const cleanups: (() => Promise<void>)[] = []
afterEach(async () => {
  await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()))
})

/** Same length and same mtime: only the inode change time tells the files apart. */
async function rewriteInPlace(path: string): Promise<void> {
  const before = await stat(path)
  const text = await readFile(path, 'utf8')
  await writeFile(path, text.replace(/^\/\//, '/*').replace(/\n$/, '*'))
  await utimes(path, before.atime, before.mtime)
}

describe('startup qualification of a standalone slot', () => {
  it('admits only a slot directly under the serving profile, or a managed one', async () => {
    const { userDataPath, slotDir } = await createQualifiableLanydSlot()
    const profile = { LANY_USER_DATA: userDataPath }

    expect(await isQualifiableLanydSlot(slotDir, profile, undefined)).toBe(true)
    expect(
      await isQualifiableLanydSlot(
        slotDir,
        { LANY_USER_DATA: join(userDataPath, 'other') },
        undefined
      )
    ).toBe(false)
    expect(
      await isQualifiableLanydSlot(
        join(userDataPath, '.lany-remote', 'runtimes'),
        profile,
        undefined
      )
    ).toBe(false)
    expect(await isQualifiableLanydSlot('/opt/lany-server/lanyd', profile, undefined)).toBe(false)

    // A data root configured through a link owns the same slots, whichever spelling the slot has.
    const alias = `${userDataPath}-alias`
    await symlink(userDataPath, alias)
    cleanups.push(() => rm(alias, { force: true }))
    const aliased = { LANY_USER_DATA: alias }
    expect(await isQualifiableLanydSlot(slotDir, aliased, undefined)).toBe(true)
    expect(
      await isQualifiableLanydSlot(
        join(alias, '.lany-remote', basename(slotDir)),
        profile,
        undefined
      )
    ).toBe(true)
    expect(await isQualifiableLanydSlot('/opt/lany-server/lanyd', aliased, undefined)).toBe(false)
    expect(
      await isQualifiableLanydSlot(
        '/opt/lany-server/lanyd',
        { [LANYD_MANAGED_ACTIVATION_ROOT_ENV]: '/x' },
        undefined
      )
    ).toBe(true)
  })

  it('vouches once for a slot the full check left untouched', async () => {
    const { slotDir, version } = await createQualifiableLanydSlot()

    const { key } = await lanydStartupQualificationUnchangedBy(
      slotDir,
      version,
      async () => 'checked'
    )
    expect(key).not.toBeNull()
    await recordLanydStartupQualification(slotDir, key!)

    const atLaunch = await lanydStartupQualificationKey(slotDir, version)
    expect(await consumeLanydStartupQualification(slotDir, atLaunch)).toBe(true)
    expect(await consumeLanydStartupQualification(slotDir, atLaunch)).toBe(false)
  })

  it('does not vouch when a file changed while the full check ran', async () => {
    const { slotDir, version, artifacts } = await createQualifiableLanydSlot()

    const { key } = await lanydStartupQualificationUnchangedBy(slotDir, version, () =>
      rewriteInPlace(join(slotDir, artifacts[0]))
    )

    expect(key).toBeNull()
  })

  it.each(['artifact', 'runtime', 'environment'] as const)(
    'requires the full check again after the %s changes',
    async (changed) => {
      const { slotDir, version, artifacts, userDataPath } = await createQualifiableLanydSlot()
      const runtime = join(userDataPath, 'node')
      await writeFile(runtime, '// runtime 1\n')
      const env = { TMPDIR: '/tmp/one' }
      await recordLanydStartupQualification(
        slotDir,
        await lanydStartupQualificationKey(slotDir, version, env, runtime)
      )

      if (changed === 'artifact') {
        await rewriteInPlace(join(slotDir, artifacts.at(-1)!))
      } else if (changed === 'runtime') {
        await rewriteInPlace(runtime)
      }
      const atLaunch = await lanydStartupQualificationKey(
        slotDir,
        version,
        changed === 'environment' ? { TMPDIR: '/tmp/two' } : env,
        runtime
      )

      expect(await consumeLanydStartupQualification(slotDir, atLaunch)).toBe(false)
    }
  )

  it.each([
    ['LANY_USE_RUST_PTY_HOST', { LANY_USE_RUST_PTY_HOST: '1' }, { LANY_USE_RUST_PTY_HOST: '0' }],
    [
      'LANY_TERMINAL_HOST_BIN',
      { LANY_TERMINAL_HOST_BIN: '/a/lany-terminal-host' },
      { LANY_TERMINAL_HOST_BIN: '/b/lany-terminal-host' }
    ]
  ] as const)(
    'invalidates qualification when %s changes',
    async (_name, initialEnv, changedEnv) => {
      const { slotDir, version, userDataPath } = await createQualifiableLanydSlot()
      const runtime = join(userDataPath, 'node')
      await writeFile(runtime, '// runtime 1\n')
      await recordLanydStartupQualification(
        slotDir,
        await lanydStartupQualificationKey(slotDir, version, initialEnv, runtime)
      )

      const atLaunch = await lanydStartupQualificationKey(slotDir, version, changedEnv, runtime)
      expect(await consumeLanydStartupQualification(slotDir, atLaunch)).toBe(false)
    }
  )
})
