import type { AiVaultSession } from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { shouldCaptureFullFirstUserPrompt } from '../../prompts/session-scanner-first-user-prompt'
import { throwIfAiVaultScanCancelled } from '../../scan-lifecycle/ai-vault-scan-cancellation'
import { parseLanyJournalSessionViaWorker } from './session-scanner-lany-journal-worker'

/** List metadata only; transcript consumers read journals through readLanyJournalTranscript. */
export async function parseLanyJournalSession(args: {
  dbPath: string
  lanySessionId: string
  platform: NodeJS.Platform
  signal?: AbortSignal
  folderWorkspacePathsById?: Readonly<Record<string, string>>
}): Promise<AiVaultSession | null> {
  throwIfAiVaultScanCancelled(args.signal)
  return parseLanyJournalSessionViaWorker({
    dbPath: args.dbPath,
    lanySessionId: args.lanySessionId,
    platform: args.platform,
    fullFirstUserPrompt: shouldCaptureFullFirstUserPrompt(),
    folderWorkspacePathsById: args.folderWorkspacePathsById,
    signal: args.signal
  })
}
