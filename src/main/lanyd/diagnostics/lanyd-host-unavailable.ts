// Remember repeatable deployment refusals per app version; host-fixable settings must be reprobed.

export class LanydHostUnsupportedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LanydHostUnsupportedError'
  }
}

export class LanydArtifactsUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LanydArtifactsUnavailableError'
  }
}

export class LanydStdioBridgeUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LanydStdioBridgeUnavailableError'
  }
}

export const LANYD_TUNNEL_UNAVAILABLE_REASON = 'ssh_tunnel_unavailable'
export const LANYD_WINDOWS_LAUNCH_REFUSED_CODE = 'lanyd_windows_launch_refused'
export const LANYD_WINDOWS_COMMAND_LINE_UNSAFE_CODE = 'lanyd_windows_command_line_unsafe'

export type LanydHostUnavailableReason =
  | 'unsupported_host'
  | 'artifacts_unavailable'
  | 'libc_unidentified'
  | 'runtime_self_test'
  | 'runtime_noexec'
  | 'windows_build_unsupported'
  | 'windows_no_extractor'
  | 'security_software'
  | 'native_preflight'
  | typeof LANYD_TUNNEL_UNAVAILABLE_REASON

const UNAVAILABLE_BY_ERROR_NAME: Record<string, LanydHostUnavailableReason> = {
  LanydHostUnsupportedError: 'unsupported_host',
  LanydArtifactsUnavailableError: 'artifacts_unavailable',
  LanydRemoteLaunchUnsupportedError: 'unsupported_host',
  UnidentifiedHostLibcError: 'libc_unidentified',
  RemoteNodeRuntimeSelfTestError: 'runtime_self_test',
  RemoteNodeRuntimeNoexecError: 'runtime_noexec',
  RemoteWindowsBuildUnsupportedError: 'windows_build_unsupported',
  RemoteNodeRuntimeNoExtractorError: 'windows_no_extractor',
  RemoteNodeRuntimeSecurityModifiedError: 'security_software',
  LanydStdioBridgeUnavailableError: LANYD_TUNNEL_UNAVAILABLE_REASON,
  LanydWindowsLaunchRefusedError: 'unsupported_host',
  LanydWindowsCommandLineError: 'unsupported_host'
}

// Native preflight, PTY self-test and permanent Windows refusals repeat; transient races do not.
const UNAVAILABLE_BY_DEFERRAL_CODE: Record<string, LanydHostUnavailableReason> = {
  lanyd_candidate_preflight_failed: 'native_preflight',
  lanyd_activation_pty_self_test_failed: 'native_preflight',
  [LANYD_WINDOWS_LAUNCH_REFUSED_CODE]: 'unsupported_host',
  [LANYD_WINDOWS_COMMAND_LINE_UNSAFE_CODE]: 'unsupported_host'
}

// Reprobed on every connect, so fixing or upgrading the host needs no new Lany Agent version.
const FIXABLE_ON_HOST: ReadonlySet<string> = new Set<LanydHostUnavailableReason>([
  'runtime_noexec',
  'windows_build_unsupported',
  'windows_no_extractor'
])

export function isLanydHostUnavailableFixableOnHost(reason: string): boolean {
  return FIXABLE_ON_HOST.has(reason)
}

export function lanydCandidateLaunchFailureCode(error: unknown): string {
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  return code === LANYD_WINDOWS_LAUNCH_REFUSED_CODE ||
    code === LANYD_WINDOWS_COMMAND_LINE_UNSAFE_CODE
    ? code
    : 'lanyd_candidate_launch_failed'
}

export function classifyLanydHostUnavailable(failure: unknown): LanydHostUnavailableReason | null {
  if (failure instanceof Error) {
    return UNAVAILABLE_BY_ERROR_NAME[failure.name] ?? null
  }
  if (failure && typeof failure === 'object' && 'code' in failure) {
    const code = failure.code
    return typeof code === 'string' ? (UNAVAILABLE_BY_DEFERRAL_CODE[code] ?? null) : null
  }
  return null
}
