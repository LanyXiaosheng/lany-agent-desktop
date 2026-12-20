import type { SshTarget } from '../../../shared/remote-runtime/ssh/ssh-types'
import type { WslLanydHostTarget } from '../../wsl/lanyd/wsl-lanyd-host-target'
import type { RemoteInstallTransport } from './remote-install-transport'
import type { LanydLaunchDetach } from './lanyd-remote-launch'

/** Host target for in-place local Linux lanyd management without SSH or WSL. */
export type LocalLanydHostTarget = {
  readonly kind: 'local'
  readonly id: string
  readonly label: string
}

/** Only id/label have the same meaning across host kinds. */
export type LanydHostTarget = SshTarget | WslLanydHostTarget | LocalLanydHostTarget

export function isWslLanydHostTarget(target: LanydHostTarget): target is WslLanydHostTarget {
  return 'kind' in target && target.kind === 'wsl'
}

export function isLocalLanydHostTarget(target: LanydHostTarget): target is LocalLanydHostTarget {
  return 'kind' in target && target.kind === 'local'
}

export function isSshLanydHostTarget(target: LanydHostTarget): target is SshTarget {
  return !isWslLanydHostTarget(target) && !isLocalLanydHostTarget(target)
}

export type LanydHostTransport = RemoteInstallTransport & {
  readonly cleanupTransport?: LanydHostTransport
  /** Verify bytes in a new private payload. The caller owns publication and cleanup. */
  readonly uploadPrivatePayload?: (
    source: string,
    destination: string,
    signal?: AbortSignal
  ) => Promise<void>
  getTarget(): LanydHostTarget
  /** Absent on SSH, which detaches with nohup. */
  readonly lanydLaunchDetach?: LanydLaunchDetach
  /** Pass client-only host facts at launch; SSH adds none. */
  readonly lanydLaunchEnv?: (
    launch: LanydLaunchEnvRequest
  ) => Promise<readonly LanydLaunchEnvEntry[]>
  /** The same host with `signal` also cancelling every command; its cleanup transport stays uncancelled. */
  readonly withOperationSignal?: (signal: AbortSignal) => LanydHostTransport
  /** POSIX transport whose every host command first runs the fence statement. */
  readonly withCommandFence?: (fence: string) => LanydHostTransport
  /** True when exec channels forward an SSH agent over a persistent SSH session (ssh2 or ControlMaster). */
  readonly hasPersistentAgentForwarding?: () => boolean
  /** True once the underlying SSH session has been permanently disposed. */
  readonly isDisposed?: () => boolean
  /** Current SSH connection status when backed by an SshConnection. */
  readonly getState?: () => { status: string }
}

/** The slot being launched; entries only its own build understands must check the version. */
export type LanydLaunchEnvRequest = { readonly fullVersion: string }

/** `keep-existing` applies the value only when the launching shell has none, so a user's own setting wins. */
export type LanydLaunchEnvEntry = readonly [name: string, value: string, mode?: 'keep-existing']
