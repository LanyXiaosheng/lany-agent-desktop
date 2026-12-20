import { NODE_RUNTIME_PIN } from '../../node-runtime/node-runtime-pin'
import type { LanydPreflightRuntimeIdentity } from './lanyd-profile-preflight'

/** What a Node slot's candidate must report: the pinned runtime, never a host Node. */
export const LANYD_NODE_RUNTIME_IDENTITY: LanydPreflightRuntimeIdentity = {
  runtime: 'node',
  runtimeVersion: NODE_RUNTIME_PIN.version
}
