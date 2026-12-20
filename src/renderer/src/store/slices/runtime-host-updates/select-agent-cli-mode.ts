import type { AppState } from '../../types'
import {
  agentCliPolicy,
  effectiveAgentCliUpdateMode
} from '../../../../../shared/updater/agent-cli-update-mode'

export function selectAgentCliMode({ settings, lanyProfileAuthStatus }: AppState) {
  return effectiveAgentCliUpdateMode(settings, agentCliPolicy(lanyProfileAuthStatus))
}
