// Remember failures only for this session so restarting retries once.
export type LanydUpdateFailureHost = { kind: 'ssh' | 'wsl'; id: string }

export type LanydUpdateFailure = { code: string; reason: string }

const failedThisLaunch = new Map<string, LanydUpdateFailure>()

function key(host: LanydUpdateFailureHost): string {
  return `${host.kind}:${host.id}`
}

export function recordLanydUpdateFailedThisLaunch(
  host: LanydUpdateFailureHost,
  failure: LanydUpdateFailure
): void {
  failedThisLaunch.set(key(host), failure)
}

export function lanydUpdateFailureThisLaunch(
  host: LanydUpdateFailureHost
): LanydUpdateFailure | null {
  return failedThisLaunch.get(key(host)) ?? null
}

export function lanydUpdateFailedThisLaunch(host: LanydUpdateFailureHost): boolean {
  return failedThisLaunch.has(key(host))
}

export function clearLanydUpdateFailedThisLaunch(host: LanydUpdateFailureHost): void {
  failedThisLaunch.delete(key(host))
}
