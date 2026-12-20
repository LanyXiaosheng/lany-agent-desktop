/** Check snapshot room before stopping a serving incumbent (#30491). */
import { lanydRemoteBaseDir } from '../install/lanyd-remote-windows-node'
import { execLanydRemoteOr } from '../install/lanyd-remote-runtime-control'
import {
  LANYD_STATE_SNAPSHOT_DIR,
  type LanydActivationRecord
} from '../activation/lanyd-activation-record'
import {
  lanydSnapshotShortfallKb,
  lanydSnapshotShortfallMessage,
  lanydSnapshotSpaceCommand,
  parseLanydSnapshotSpace
} from './lanyd-state-snapshot-space'
import { joinRemotePath } from '../../ssh/remote-host/ssh-remote-platform'
import { isUnconfirmedSshCommandTermination } from '../../ssh/remote-exec/remote-exec-command'
import type { LanydSlotOptions } from '../activation/lanyd-recovery-slot'

export const LANYD_SNAPSHOT_SPACE_INSUFFICIENT_CODE = 'lanyd_snapshot_space_insufficient'

export function lanydSnapshotsRoot(options: Pick<LanydSlotOptions, 'host' | 'remoteHome'>): string {
  return joinRemotePath(
    options.host,
    lanydRemoteBaseDir(options.host, options.remoteHome),
    LANYD_STATE_SNAPSHOT_DIR
  )
}

/** Unknown room proceeds to authoritative capture; return a refusal only for proven insufficient space. */
export async function lanydSnapshotRoomRefusal(
  options: LanydSlotOptions,
  record: LanydActivationRecord,
  fullVersion: string
): Promise<string | null> {
  const baseDir = lanydRemoteBaseDir(options.host, options.remoteHome)
  const command = lanydSnapshotSpaceCommand(
    options.host,
    options.userDataDir,
    lanydSnapshotsRoot(options),
    baseDir,
    record.snapshot ? [record.snapshot.dirName] : []
  )
  if (!command) {
    return null
  }
  const space = parseLanydSnapshotSpace(await measureRoom(options, command))
  const shortfall = lanydSnapshotShortfallKb(space)
  return space && shortfall !== null
    ? lanydSnapshotShortfallMessage(space, shortfall, {
        userDataDir: options.userDataDir,
        baseDir,
        fullVersion,
        active: record.active
      })
    : null
}

async function measureRoom(options: LanydSlotOptions, command: string): Promise<string> {
  try {
    return await execLanydRemoteOr(options, command)
  } catch (error) {
    // Unconfirmed read-only cleanup leaves room unknown; capture decides, unless caller cancelled.
    if (isUnconfirmedSshCommandTermination(error) && !options.signal?.aborted) {
      return ''
    }
    throw error
  }
}
