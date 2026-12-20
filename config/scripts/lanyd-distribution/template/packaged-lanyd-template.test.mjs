import { createRequire } from 'node:module'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { lanydTemplateMacEntitlements } = require('./packaged-lanyd-template.cjs')

const ENTITLEMENTS = '/repo/resources/build/entitlements.mac.plist'
const TEMPLATE_DIR = join('/app/Contents/Resources', 'lanyd-template')

describe('lanydTemplateMacEntitlements', () => {
  it('gives the lanyd server binary the app entitlements', () => {
    const lanyd = join(TEMPLATE_DIR, 'targets', 'darwin-arm64', 'lanyd')
    expect(lanydTemplateMacEntitlements(lanyd, ENTITLEMENTS)).toBe(ENTITLEMENTS)
  })

  it('signs other template binaries with default entitlements', () => {
    for (const path of [
      join('/app/Contents/Resources', 'ripgrep', 'darwin-arm64', 'rg'),
      join(TEMPLATE_DIR, 'targets', 'darwin-x64', 'lanyd-browser'),
      join(TEMPLATE_DIR, 'targets', 'darwin-x64', 'lanyd.node'),
      join(TEMPLATE_DIR, 'lanyd', 'addon.node')
    ]) {
      expect(lanydTemplateMacEntitlements(path, ENTITLEMENTS)).toBeUndefined()
    }
  })
})
