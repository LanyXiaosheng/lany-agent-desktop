import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { ORCAD_SERVER_ENTRY_FILENAME } from '../../shared/remote-runtime/lanyd-distribution/lanyd-artifacts'
import {
  assertOrcadServerRuntime,
  handoffToBundledOrcad
} from './runtime-launch/lanyd-bundled-runtime'
import { ORCAD_EXIT_CONFIGURATION } from './serve-startup/lanyd-configuration-exit'
import { enableManagedOrcadCompileCache } from './runtime-launch/lanyd-compile-cache'

declare const ORCAD_SERVER_SHA256: string

let loadServer: (() => void) | undefined

try {
  if (!handoffToBundledOrcad()) {
    assertOrcadServerRuntime()
    const entry = realpathSync(process.argv[1] ?? __filename)
    const server = join(dirname(entry), ORCAD_SERVER_ENTRY_FILENAME)
    if (createHash('sha256').update(readFileSync(server)).digest('hex') !== ORCAD_SERVER_SHA256) {
      throw new Error('The Lany Agent server does not match its launcher')
    }
    loadServer = () => {
      enableManagedOrcadCompileCache(dirname(entry))
      createRequire(entry)(server)
    }
  }
} catch (error) {
  console.error('lanyd: failed to launch:', error)
  process.exit(ORCAD_EXIT_CONFIGURATION)
}

loadServer?.()
