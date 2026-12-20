import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { LANYD_SERVER_ENTRY_FILENAME } from '../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import {
  assertLanydServerRuntime,
  handoffToBundledLanyd
} from './runtime-launch/lanyd-bundled-runtime'
import { LANYD_EXIT_CONFIGURATION } from './serve-startup/lanyd-configuration-exit'
import { enableManagedLanydCompileCache } from './runtime-launch/lanyd-compile-cache'

declare const LANYD_SERVER_SHA256: string

let loadServer: (() => void) | undefined

try {
  if (!handoffToBundledLanyd()) {
    assertLanydServerRuntime()
    const entry = realpathSync(process.argv[1] ?? __filename)
    const server = join(dirname(entry), LANYD_SERVER_ENTRY_FILENAME)
    if (createHash('sha256').update(readFileSync(server)).digest('hex') !== LANYD_SERVER_SHA256) {
      throw new Error('The Lany Agent server does not match its launcher')
    }
    loadServer = () => {
      enableManagedLanydCompileCache(dirname(entry))
      createRequire(entry)(server)
    }
  }
} catch (error) {
  console.error('lanyd: failed to launch:', error)
  process.exit(LANYD_EXIT_CONFIGURATION)
}

loadServer?.()
