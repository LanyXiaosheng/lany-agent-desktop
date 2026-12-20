/** Files the standalone server and its `lany serve --supervise` parent exchange across a cutover. */
import { join } from 'node:path'
import type { LanydHealth } from '../lanyd-distribution/lanyd-health-types'

export const LANYD_REMOTE_DIRNAME = '.lany-remote'
export const LANYD_PENDING_ACTIVATION_FILENAME = 'lanyd-pending-activation.json'
export const LANYD_UPDATE_NOTICE_FILENAME = 'lanyd-update-notice.json'

/** Version-stable slot files; a newer tarball's full manifest is unknown to an older supervisor. */
export const LANYD_TARBALL_CORE_ARTIFACTS: readonly string[] = [
  'lanyd.js',
  'lanyd-server.js',
  'out/cli/index.js',
  'out/package.json',
  'daemon-entry.js',
  '.version',
  '.runtime-node'
]

/** Version-stable slot files for standalone Bun server tarballs (zero pinned Node). */
export const LANYD_STANDALONE_TARBALL_CORE_ARTIFACTS: readonly string[] = [
  'lanyd',
  'bin/lany-terminal-host',
  'bin/lany-sidecar',
  'bin/journal-file-lock',
  'out/cli/index.js',
  'out/package.json',
  'daemon-entry.js',
  '.version',
  '.build-hash'
]

type LanydServerTarballIdentity = { appVersion: string; lanydVersion: string; target: string }

export type LanydServerTarballManifest =
  | (LanydServerTarballIdentity & { runtime: 'node'; nodeVersion: string })
  | (LanydServerTarballIdentity & { runtime: 'standalone-bun' })

export type LanydPendingActivationIntent = {
  schemaVersion: 1
  candidateVersion: string
  candidateAppVersion: string
  buildHash: string
  fromVersion: string
  requestedAt: string
  incumbentPid: number
}

/** Left by the supervisor for whichever server runs next, so a client waiting on `targetVersion` learns it failed. */
export type LanydUpdateFailureNotice = {
  schemaVersion: 1
  failurePhase: 'install'
  targetVersion: string
  message: string
  failedAt: string
}

export function lanydPendingActivationPath(userDataPath: string): string {
  return join(userDataPath, LANYD_REMOTE_DIRNAME, LANYD_PENDING_ACTIVATION_FILENAME)
}

export function lanydUpdateNoticePath(userDataPath: string): string {
  return join(userDataPath, LANYD_REMOTE_DIRNAME, LANYD_UPDATE_NOTICE_FILENAME)
}

/** Parses the tarball's `VERSION` file; null means it is not one this build understands. */
export function parseLanydServerTarballManifest(raw: string): LanydServerTarballManifest | null {
  const fields = new Map<string, string>()
  for (const line of raw.split(/\r?\n/u)) {
    const match = /^(\S+)\s+(\S.*)$/u.exec(line.trim())
    if (match) {
      // A repeated key is ambiguous about which build this is.
      if (fields.has(match[1])) {
        return null
      }
      fields.set(match[1], match[2].trim())
    }
  }
  const appVersion = fields.get('lany')
  const lanydVersion = fields.get('lanyd')
  const target = fields.get('target')
  const nodeVersion = fields.get('node')
  const runtime = fields.get('runtime')
  if (!appVersion || !lanydVersion || !target) {
    return null
  }
  if (runtime === undefined && nodeVersion) {
    return { runtime: 'node', appVersion, lanydVersion, target, nodeVersion }
  }
  return runtime === 'standalone-bun' && nodeVersion === undefined
    ? { runtime, appVersion, lanydVersion, target }
    : null
}

function parseRecord(raw: string): Map<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? new Map(Object.entries(parsed))
      : null
  } catch {
    return null
  }
}

function text(fields: Map<string, unknown>, key: string, pattern = /\S/u): string | null {
  const value = fields.get(key)
  return typeof value === 'string' && pattern.test(value) ? value : null
}

export function parseLanydPendingActivationIntent(
  raw: string
): LanydPendingActivationIntent | null {
  const fields = parseRecord(raw)
  if (!fields || fields.get('schemaVersion') !== 1) {
    return null
  }
  const candidateVersion = text(fields, 'candidateVersion', /^\d+\.\d+\.\d+\+[a-f0-9]{12}$/u)
  const candidateAppVersion = text(fields, 'candidateAppVersion')
  const buildHash = text(fields, 'buildHash', /^[a-f0-9]{16}$/u)
  const fromVersion = text(fields, 'fromVersion')
  const requestedAt = text(fields, 'requestedAt')
  const incumbentPid = fields.get('incumbentPid')
  if (
    !candidateVersion ||
    !candidateAppVersion ||
    !buildHash ||
    !fromVersion ||
    !requestedAt ||
    typeof incumbentPid !== 'number' ||
    !Number.isSafeInteger(incumbentPid) ||
    incumbentPid <= 0
  ) {
    return null
  }
  return {
    schemaVersion: 1,
    candidateVersion,
    candidateAppVersion,
    buildHash,
    fromVersion,
    requestedAt,
    incumbentPid
  }
}

/** Set on a foreground server child whose supervisor holds its IPC channel: losing it stops the child. */
export const LANY_SERVE_SUPERVISOR_IPC_ENV = 'LANY_SERVE_SUPERVISOR_IPC'
/** Names the cutover a candidate belongs to; it serves nothing until that cutover commits. */
export const LANY_SERVE_CANDIDATE_TXN_ENV = 'LANY_SERVE_CANDIDATE_TXN'
export const LANYD_SUPERVISOR_IPC_VERSION = '1'
const SUPERVISOR_MESSAGE_TYPE = 'lany:serve-supervisor'

/** What this build's preflight declares about itself as an update candidate. */
export const LANYD_CANDIDATE_COMMIT_PROOF = {
  supervisorIpc: LANYD_SUPERVISOR_IPC_VERSION,
  heldIngress: true
} as const

/** False for a build that would serve, or take agent work, before its cutover commits. */
export function lanydCandidateAwaitsCommit(
  proof: { supervisorIpc: string; heldIngress: boolean } | undefined
): boolean {
  return proof?.supervisorIpc === LANYD_SUPERVISOR_IPC_VERSION && proof.heldIngress
}

/** What a bound candidate proves privately to its supervisor before any client can see it. */
export type LanydCandidateBound = {
  pid: number
  runtimeId: string
  boundEndpoint: string | null
  health: LanydHealth
}

/** `arm` lets the candidate take the profile, `bound` reports it, `commit` lets it serve. */
export type LanydSupervisorMessage = { type: typeof SUPERVISOR_MESSAGE_TYPE; txn: string } & (
  | { kind: 'arm' | 'commit' }
  | { kind: 'bound'; bound: LanydCandidateBound }
)

export function lanydSupervisorMessage(
  txn: string,
  body: { kind: 'arm' | 'commit' } | { kind: 'bound'; bound: LanydCandidateBound }
): LanydSupervisorMessage {
  return { type: SUPERVISOR_MESSAGE_TYPE, txn, ...body }
}

/** Null for anything not addressed to this cutover, so a stale or foreign message cannot advance it. */
export function parseLanydSupervisorMessage(
  value: unknown,
  txn: string
): LanydSupervisorMessage | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }
  const fields = new Map<string, unknown>(Object.entries(value))
  if (fields.get('type') !== SUPERVISOR_MESSAGE_TYPE || fields.get('txn') !== txn) {
    return null
  }
  const kind = fields.get('kind')
  if (kind === 'arm' || kind === 'commit') {
    return lanydSupervisorMessage(txn, { kind })
  }
  const bound = fields.get('bound')
  if (kind !== 'bound' || typeof bound !== 'object' || bound === null) {
    return null
  }
  const {
    pid,
    runtimeId,
    boundEndpoint,
    health
  }: Partial<Record<keyof LanydCandidateBound, unknown>> = bound
  if (
    typeof pid !== 'number' ||
    typeof runtimeId !== 'string' ||
    (boundEndpoint !== null && typeof boundEndpoint !== 'string') ||
    typeof health !== 'object' ||
    health === null
  ) {
    return null
  }
  return lanydSupervisorMessage(txn, {
    kind: 'bound',
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: evaluateLanydActivation validates every health field it trusts before a commit.
    bound: { pid, runtimeId, boundEndpoint, health: health as LanydHealth }
  })
}
