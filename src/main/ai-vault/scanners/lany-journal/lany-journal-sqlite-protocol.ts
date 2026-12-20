import type {
  AiVaultAgent,
  AiVaultScanIssue,
  AiVaultSession
} from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { extractString } from '../../../../shared/text/trimmed-string'
import { splitWorktreeIdForFilesystem } from '../../../../shared/worktree/id'
import type { TranscriptMessage } from '../../transcripts/session-transcript-consumers'

export type LanyJournalDiscoveryRow = {
  sessionId: string
  nativeId: string | null
  agent: AiVaultAgent
  cwd: string | null
  mtimeMs: number
  lastSequence: number
}

export type LanyJournalDiscoverValue = {
  rows: LanyJournalDiscoveryRow[]
  issues: AiVaultScanIssue[]
}

export type LanyJournalCaptureResume = {
  afterSequence: number
  prefixHash: string
}

export type LanyJournalCaptureValue = {
  session: AiVaultSession | null
  messages: TranscriptMessage[]
  mode: 'append' | 'replace'
  committedSequence: number
  prefixHash?: string
}

export type LanyJournalDiscoverRequest = {
  id: number
  kind: 'lanyJournalDiscover'
  dbPath: string
  folderWorkspacePathsById?: Readonly<Record<string, string>>
}

export type LanyJournalParseRequest = {
  id: number
  kind: 'lanyJournalParse'
  dbPath: string
  lanySessionId: string
  platform: NodeJS.Platform
  fullFirstUserPrompt?: boolean
  folderWorkspacePathsById?: Readonly<Record<string, string>>
}

export type LanyJournalCaptureRequest = {
  id: number
  kind: 'lanyJournalCapture'
  dbPath: string
  lanySessionId: string
  platform: NodeJS.Platform
  folderWorkspacePathsById?: Readonly<Record<string, string>>
  resume?: LanyJournalCaptureResume
}

export type LanyJournalSqliteRequest =
  | LanyJournalDiscoverRequest
  | LanyJournalParseRequest
  | LanyJournalCaptureRequest

export type LanyJournalSqliteResponse =
  | {
      id: number
      ok: true
      kind: 'lanyJournalDiscover'
      value: LanyJournalDiscoverValue
      maxSnapshotMs?: number
    }
  | {
      id: number
      ok: true
      kind: 'lanyJournalParse'
      value: AiVaultSession | null
      maxSnapshotMs?: number
    }
  | {
      id: number
      ok: true
      kind: 'lanyJournalCapture'
      value: LanyJournalCaptureValue
      maxSnapshotMs?: number
    }
  | { id: number; ok: false; error: string; maxSnapshotMs?: number }

export function isLanyJournalSqliteRequest(request: {
  kind: string
}): request is LanyJournalSqliteRequest {
  return (
    request.kind === 'lanyJournalDiscover' ||
    request.kind === 'lanyJournalParse' ||
    request.kind === 'lanyJournalCapture'
  )
}

export function resolveLanyJournalRecordCwd(
  launchDirectory: string | null,
  workspaceId: string | null,
  workspaceKind: string | null,
  folderWorkspacePathsById?: Readonly<Record<string, string>>
): string | null {
  if (launchDirectory) {
    return launchDirectory
  }
  if (!workspaceId) {
    return null
  }
  if (workspaceKind === 'folder') {
    return extractString(folderWorkspacePathsById?.[workspaceId])
  }
  return splitWorktreeIdForFilesystem(workspaceId)?.worktreePath ?? null
}
