import {
  compareAppVersions,
  isValidAppVersion
} from '../../../shared/app-lifecycle/identity/app-version'
import type { LanydManagedPastLiveTerminals } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import type { LanydActivationRecord } from '../activation/lanyd-activation-record'
import type { LanydUpdateForce } from '../activation/lanyd-update-plan'
import {
  refuseLanydHostDowngrade,
  type LanydHostVersionRefusal
} from '../activation/lanyd-host-version-admission'

export type ManagedLanydAutoUpdateSkip =
  | 'current'
  | 'no-template'
  | 'rolled-back'
  | 'failed-before'
  | 'migrating'
  | LanydHostVersionRefusal

/** Connect honors all skips; Update retries local failures/rollbacks; Force also lifts version skips. */
export type LanydUpdateIntent = 'connect' | 'update' | 'force'

export type ManagedLanydAutoUpdatePlan =
  | { action: 'update' }
  | { action: 'skip'; reason: ManagedLanydAutoUpdateSkip }

export function planManagedLanydAutoUpdate(input: {
  record: LanydActivationRecord
  candidateVersion: string | null
  appVersion: string
  failedBefore: boolean
}): ManagedLanydAutoUpdatePlan {
  const { record, candidateVersion } = input
  if (!candidateVersion) {
    return { action: 'skip', reason: 'no-template' }
  }
  if (record.active === candidateVersion) {
    return { action: 'skip', reason: 'current' }
  }
  if (record.rolledBackFrom === candidateVersion) {
    return { action: 'skip', reason: 'rolled-back' }
  }
  const refusal = refuseLanydHostDowngrade(record, candidateVersion, input.appVersion)
  if (refusal) {
    return { action: 'skip', reason: refusal }
  }
  // A stopped host has no serving fallback; retry even after a prior failed attempt.
  if (record.active === null && record.previous !== null) {
    return { action: 'update' }
  }
  return input.failedBefore ? { action: 'skip', reason: 'failed-before' } : { action: 'update' }
}

export function planLanydUpdateForIntent(
  intent: LanydUpdateIntent,
  input: Parameters<typeof planManagedLanydAutoUpdate>[0]
): ManagedLanydAutoUpdatePlan {
  if (intent === 'force') {
    return { action: 'update' }
  }
  if (intent === 'connect') {
    return planManagedLanydAutoUpdate(input)
  }
  const { rolledBackFrom: _retried, ...record } = input.record
  return planManagedLanydAutoUpdate({ ...input, record, failedBefore: false })
}

/** Full force over an uncounted census ends terminals lanyd runs itself, so it needs a confirmation, never a bare force. */
export function managedLanydUpdateForce(input: {
  force?: boolean
  pastLiveTerminals?: LanydManagedPastLiveTerminals
  /** The caller confirmed terminals lanyd runs itself end, as CLI `--force --yes` does. */
  endInProcessTerminals?: boolean
}): LanydUpdateForce | undefined {
  if (input.pastLiveTerminals) {
    return input.pastLiveTerminals.uncounted ? true : 'live-terminals'
  }
  if (!input.force) {
    return input.force
  }
  return input.endInProcessTerminals === true ? true : 'live-terminals'
}

export function admitLanydRecordForIntent(
  intent: LanydUpdateIntent,
  appVersion: string
): (record: LanydActivationRecord, candidateVersion: string) => string | null {
  return (record, candidateVersion) =>
    lanydUpdateSkipRefusal(
      planLanydUpdateForIntent(intent, {
        record,
        candidateVersion,
        appVersion,
        failedBefore: false
      }),
      record,
      candidateVersion,
      appVersion
    )
}

export function lanydUpdateSkipRefusal(
  plan: ManagedLanydAutoUpdatePlan,
  record: LanydActivationRecord,
  candidateVersion: string,
  appVersion: string
): string | null {
  if (plan.action !== 'skip' || plan.reason === 'current') {
    return null
  }
  return plan.reason === 'rolled-back'
    ? `This host's server rolled back from ${candidateVersion}, so a connect does not activate ` +
        'it again; choose Update or Force to retry it.'
    : `Lany Agent ${record.activeAppVersion} last ran this host's server, newer than this ` +
        `Lany Agent (${appVersion}). Update Lany Agent to start it.`
}

/** Content hashes cannot order updates: compare Lany Agent versions, or for legacy hosts offer only this desktop's previously deferred build. */
export function availableManagedLanydUpdate(input: {
  record: LanydActivationRecord
  candidateVersion: string | null
  appVersion: string
  /** The build this desktop's last Update or connect deferred on this host. */
  deferredCandidateVersion: string | null
}): string | null {
  const { record, candidateVersion, appVersion } = input
  const hostAppVersion = record.activeAppVersion
  if (!candidateVersion || record.active === null || !isValidAppVersion(appVersion)) {
    return null
  }
  const ordered = hostAppVersion
    ? isValidAppVersion(hostAppVersion) && compareAppVersions(appVersion, hostAppVersion) >= 0
    : input.deferredCandidateVersion === candidateVersion
  if (!ordered) {
    return null
  }
  // Connect rules: a build the user rolled back from is not advertised again.
  const plan = planManagedLanydAutoUpdate({
    record,
    candidateVersion,
    appVersion,
    failedBefore: false
  })
  return plan.action === 'update' ? candidateVersion : null
}

/** Update anyway was confirmed over one incumbent build; a build activated since then voids it. */
export function admitConfirmedIncumbent(
  admit: (record: LanydActivationRecord, candidateVersion: string) => string | null,
  incumbentVersion: string | null
): (record: LanydActivationRecord, candidateVersion: string) => string | null {
  return (record, candidateVersion) =>
    record.active !== incumbentVersion
      ? "This host's server changed since the update was confirmed. Review it and update again."
      : admit(record, candidateVersion)
}
