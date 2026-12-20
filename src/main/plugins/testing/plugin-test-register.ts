/** `node --import lany-test-register.mjs`: installs the plugin test hooks shipped beside it. */
import { register } from 'node:module'

register('./lany-test-hooks.mjs', import.meta.url)
