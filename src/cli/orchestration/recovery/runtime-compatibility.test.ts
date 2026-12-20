import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  resolveCompatibilityCliCommand,
  resolvePackagedWindowsCompatibilityCommand,
  withInvokedCliCommandInNextStep
} from './runtime-compatibility'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('resolvePackagedWindowsCompatibilityCommand', () => {
  it('accepts the packaged launcher path a shared tool process publishes', () => {
    vi.stubEnv('ORCA_WINDOWS_PACKAGED_CLI_LAUNCHER', '1')
    vi.stubEnv(
      'ORCA_CLI_COMMAND',
      'C:\\Users\\alice\\AppData\\Local\\Programs\\orca\\resources\\bin\\lany.exe'
    )
    expect(resolvePackagedWindowsCompatibilityCommand()).toBe('lany')
  })

  it('accepts a POSIX lany-ide path', () => {
    vi.stubEnv('ORCA_WINDOWS_PACKAGED_CLI_LAUNCHER', '1')
    vi.stubEnv('ORCA_CLI_COMMAND', '/opt/stably-orca/lany-ide')
    expect(resolvePackagedWindowsCompatibilityCommand()).toBe('lany-ide')
  })

  it('accepts mixed-case Windows executable basenames', () => {
    vi.stubEnv('ORCA_WINDOWS_PACKAGED_CLI_LAUNCHER', '1')
    vi.stubEnv('ORCA_CLI_COMMAND', 'C:\\Program Files\\Lany\\resources\\bin\\Lany.exe')
    expect(resolvePackagedWindowsCompatibilityCommand()).toBe('lany')
  })

  it('still refuses anything that is not the Lany Agent launcher', () => {
    vi.stubEnv('ORCA_WINDOWS_PACKAGED_CLI_LAUNCHER', '1')
    vi.stubEnv('ORCA_CLI_COMMAND', 'C:\\Tools\\lany-dev.exe')
    expect(() => resolvePackagedWindowsCompatibilityCommand()).toThrow(
      'did not provide a valid resume command'
    )
  })
})

describe('resolveCompatibilityCliCommand', () => {
  it('names a dev launcher path as lany-dev', () => {
    vi.stubEnv('ORCA_CLI_COMMAND', '/home/alice/orca/out/lany-dev')
    expect(resolveCompatibilityCliCommand()).toBe('lany-dev')
  })
})

describe('withInvokedCliCommandInNextStep', () => {
  it.runIf(process.platform === 'linux')(
    'rewrites executable commands without corrupting quoted selectors',
    () => {
      vi.stubEnv('ORCA_CLI_COMMAND', 'lany-ide')
      expect(
        withInvokedCliCommandInNextStep(
          "Run `lany computer get-app-state --app <app> --json --environment 'orca dev'` to see what the app shows now."
        )
      ).toBe(
        "Run `lany-ide computer get-app-state --app <app> --json --environment 'orca dev'` to see what the app shows now."
      )
      expect(
        withInvokedCliCommandInNextStep(
          "Run `lany computer get-app-state --app <app> --json --environment 'run orca dev'` to see what the app shows now."
        )
      ).toBe(
        "Run `lany-ide computer get-app-state --app <app> --json --environment 'run orca dev'` to see what the app shows now."
      )
      expect(
        withInvokedCliCommandInNextStep(
          "lany status --environment 'it'\\''$ orca `orca dev`' --json"
        )
      ).toBe("lany-ide status --environment 'it'\\''$ orca `orca dev`' --json")
      expect(
        withInvokedCliCommandInNextStep(
          "Do not re-run 'lany open' to recover, or check 'lany status --json'."
        )
      ).toBe("Do not re-run 'lany-ide open' to recover, or check 'lany-ide status --json'.")
      expect(withInvokedCliCommandInNextStep('Element "a`b" not found. Run `orca snapshot`.')).toBe(
        'Element "a`b" not found. Run `lany-ide snapshot`.'
      )
    }
  )
})
