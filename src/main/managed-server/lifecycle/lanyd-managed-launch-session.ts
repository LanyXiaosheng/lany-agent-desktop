import type { LanydManagedRestartResult } from '../../../shared/remote-runtime/lanyd-lifecycle/lanyd-managed-runtime'
import {
  lanydLaunchSshSessionProbeCommand,
  parseLanydLaunchSshSession,
  recordsLanydLaunchSshSession,
  type LanydLaunchSshSession
} from '../install/lanyd-launch-ssh-session'
import { withManagedLanydLifecycle } from './lanyd-managed-lifecycle'
import {
  managedLanydInstallDir,
  managedLanydSlot,
  requireManagedLanydEnvironment,
  requireManagedLanydInfrastructure,
  resolveLinkedLanydContext
} from './lanyd-managed-runtime-context'
import { resolveLanydRemoteContext } from '../install/lanyd-remote-context'

import { rebuildLanydManagedTunnel } from './lanyd-managed-tunnel'
import { wakeStoppedManagedLanyd } from './lanyd-managed-wake'
import { lanydSlotDir } from '../activation/lanyd-recovery-slot'
import { execLanydRemote } from '../install/lanyd-remote-runtime-control'
import { collectManagedTerminalCensus } from './lanyd-terminal-census-client'
import { updateTerminalCounts } from '../activation/lanyd-fenced-stop'
import { stopIdleLanydForRestart } from './lanyd-idle-restart-stop'
import { englishTranslate } from '../../../shared/i18n/english-translate'
import { getRuntimeDesktopSurface } from '../../runtime/construction/runtime-desktop-surface'

export async function readManagedLanydLaunchSshSession(
  userDataPath: string,
  environmentId: string
): Promise<LanydLaunchSshSession> {
  const { deployment } = await requireManagedLanydEnvironment(userDataPath, environmentId)
  const { connectionManager, targetStore } = requireManagedLanydInfrastructure()
  const target = targetStore.getTarget(deployment.sshTargetId)
  // Background checks must not reconnect hosts the user left.
  const connection =
    target && connectionManager.getState(target.id)?.status === 'connected'
      ? (connectionManager.getConnection(target.id) ?? null)
      : null
  if (!target || !connection) {
    return 'unverifiable'
  }
  const context = await resolveLanydRemoteContext(target, connection)
  if (!recordsLanydLaunchSshSession(context.host)) {
    return 'not-applicable'
  }
  const active = context.activationRecord.active
  if (!active) {
    return 'not-recorded'
  }
  return parseLanydLaunchSshSession(
    await execLanydRemote(
      { conn: context.connection, host: context.host },
      lanydLaunchSshSessionProbeCommand(
        context.host,
        managedLanydInstallDir(context, active),
        context.userDataDir
      )
    )
  )
}

/** Restart only without terminals: surviving daemons retain the old SSH-session attribution. */
export async function restartManagedLanydEnvironment(
  userDataPath: string,
  selector: string
): Promise<LanydManagedRestartResult> {
  return await withManagedLanydLifecycle(
    userDataPath,
    selector,
    async ({ environment, deployment }) => {
      const context = await resolveLinkedLanydContext(environment, deployment)
      if (!context.activationRecord.active) {
        const translate = getRuntimeDesktopSurface().translateNotification ?? englishTranslate
        return {
          outcome: 'not-restarted',
          reason: translate(
            'settings.recoverServer.errors.noActivatedServer',
            'This host has no activated Lany Agent server.'
          )
        }
      }
      const counts = updateTerminalCounts((options) =>
        collectManagedTerminalCensus(
          userDataPath,
          environment,
          context.activationRecord,
          undefined,
          options
        )
      )
      // Reject live terminals before waiting for the host lock.
      const census = await counts.countFirst()
      if (census.liveSessions !== 0) {
        return {
          outcome: 'terminals-running',
          liveSessions: census.liveSessions,
          liveRelays: census.liveRelays
        }
      }
      const slot = managedLanydSlot(context, deployment.remotePort)
      const stopped = await stopIdleLanydForRestart(slot, counts)
      if (stopped.state === 'terminals-running') {
        return {
          outcome: 'terminals-running',
          liveSessions: stopped.liveSessions,
          liveRelays: stopped.liveRelays
        }
      }
      if (stopped.state === 'kept') {
        return { outcome: 'not-restarted', reason: stopped.reason }
      }
      // Wake even when daemon retirement failed: the stopped server cannot serve clients.
      const wake = await wakeStoppedManagedLanyd(slot)
      if (wake.outcome !== 'started' && wake.outcome !== 'serving') {
        const translate = getRuntimeDesktopSurface().translateNotification ?? englishTranslate
        return {
          outcome: 'not-restarted',
          reason:
            wake.outcome === 'recovery-refused'
              ? wake.reason
              : translate(
                  'settings.recoverServer.errors.stoppedButDidNotStart',
                  'This host’s Lany Agent server stopped but did not start again ({{outcome}}); reconnect to start it.',
                  { outcome: wake.outcome }
                )
        }
      }
      // Restart may bind a different port than the existing forward.
      await rebuildLanydManagedTunnel(userDataPath, environment.id)
      const dir = lanydSlotDir(slot, stopped.version)
      if (stopped.state === 'daemon-kept') {
        // A retained daemon keeps old attribution, so preserve the warning.
        return { outcome: 'not-restarted', reason: stopped.reason }
      }
      const session = parseLanydLaunchSshSession(
        await execLanydRemote(
          slot,
          lanydLaunchSshSessionProbeCommand(slot.host, dir, slot.userDataDir)
        )
      )
      if (session === 'exited') {
        const translate = getRuntimeDesktopSurface().translateNotification ?? englishTranslate
        return {
          outcome: 'not-restarted',
          reason: translate(
            'settings.recoverServer.errors.restartedEndedSshSession',
            'This host’s Lany Agent server restarted, but its terminals still belong to an SSH session that has ended: its terminal daemon was still running, or this connection opens a new SSH session for each command. Turn on SSH connection reuse for this host if it is off, then restart again.'
          )
        }
      }
      return { outcome: 'restarted', environmentId: environment.id }
    }
  )
}
