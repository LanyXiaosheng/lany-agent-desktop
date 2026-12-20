import process from 'node:process'
import {
  isLanyInternalChildName,
  LANY_INTERNAL_CHILD_FLAG
} from '../../../../src/shared/runtime/lanyd-internal-child'

async function bootLanydBunBinary(): Promise<void> {
  if (process.argv[2] === LANY_INTERNAL_CHILD_FLAG) {
    const childName = process.argv[3] ?? ''
    const remainingArgs = process.argv.slice(4)
    if (!isLanyInternalChildName(childName)) {
      process.stderr.write(`Unknown internal Lany Agent child target: ${childName}\n`)
      process.exit(1)
    }
    if (childName === 'cli') {
      process.argv = [process.argv[0] ?? process.execPath, process.execPath, ...remainingArgs]
      const cliCwd =
        typeof process.env.LANY_CLI_CWD === 'string' && process.env.LANY_CLI_CWD.length > 0
          ? process.env.LANY_CLI_CWD
          : process.cwd()
      if (remainingArgs[0] === 'mcp' && remainingArgs[1] === 'stdio-bridge') {
        const { main } = await import('../../../../src/cli/index')
        await main(remainingArgs, cliCwd)
      } else {
        await import('../../../../src/cli/runtime/app-launch/packaged-cli-interpreter')
        const { runCliExecutable } = await import('../../../../src/cli/cli-main')
        await runCliExecutable(remainingArgs, cliCwd)
      }
      return
    }
    const { dispatchLanydInternalMainChild } = await import('./lanyd-internal-child-dispatch')
    await dispatchLanydInternalMainChild(childName, remainingArgs)
    return
  }

  await import('../../../../src/main/lanyd/main')
}

void bootLanydBunBinary().catch((error: unknown) => {
  console.error('[lanyd-bun] Fatal startup error:', error)
  process.exit(1)
})
