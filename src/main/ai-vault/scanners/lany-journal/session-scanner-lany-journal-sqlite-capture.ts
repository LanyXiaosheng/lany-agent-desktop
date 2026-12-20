import type { Hash } from 'node:crypto'
import { existsSync } from 'node:fs'
import type { AiVaultSession } from '../../../../shared/ai-vault/contracts/ai-vault-types'
import { timedSqliteStatement } from '../../../native-chat/agent-session-journal/journal-read-snapshot-span'
import type SyncDatabase from '../../../sqlite/sync-database'
import { tableExists } from '../../../opencode-usage/schema-helpers'
import { asRecord } from '../../parsing/session-record-fields'
import { finalizeSession } from '../../parsing/session-scanner-accumulator'
import {
  captureWithTextBudget,
  OPENCODE_CAPTURE_RECORD_LIMIT
} from '../opencode/sqlite/opencode-transcript-capture-limits'
import { readOpenCodeDatabase } from '../opencode/sqlite/session-scanner-opencode-sqlite-open'
import type { TranscriptMessageSink } from '../../transcripts/session-transcript-consumers'
import { transcriptMessagesFromDecodedMessage } from '../../transcripts/session-transcript-message-content'
import type {
  LanyJournalCaptureResume,
  LanyJournalCaptureValue
} from './lany-journal-sqlite-protocol'
import {
  createLanyJournalPrefixHasher,
  updateLanyJournalPrefixHash,
  verifyLanyJournalPrefixHash,
  type LanyJournalPrefixScope
} from './session-scanner-lany-journal-prefix-hash'
import {
  buildRowDecoder,
  buildTailSeqColumn,
  createJournalAccumulator,
  populatePreviewMetadata,
  readLanyJournalVisibleMessages,
  VISIBLE_MESSAGE_WHERE,
  type LanyJournalReadArgs
} from './session-scanner-lany-journal-sqlite-read'

type LanyJournalCaptureArgs = Omit<LanyJournalReadArgs, 'fullFirstUserPrompt'> & {
  resume?: LanyJournalCaptureResume
}

type LanyJournalCaptureOutcome = {
  session: AiVaultSession | null
  mode: 'append' | 'replace'
  committedSequence: number
  prefixHash?: string
}

type CaptureContext = LanyJournalPrefixScope & {
  args: LanyJournalCaptureArgs
  sink: TranscriptMessageSink
  projection: string
  decodeRow: ReturnType<typeof buildRowDecoder>
}

const EMPTY_OUTCOME: LanyJournalCaptureOutcome = {
  session: null,
  mode: 'replace',
  committedSequence: 0
}

/** Streams and hashes visible messages after afterSequence (all when null). */
function streamVisibleMessages(
  ctx: CaptureContext,
  hasher: Hash,
  afterSequence: number | null
): void {
  const afterClause = afterSequence === null ? '' : ' AND sequence > ?'
  const rows = ctx.db
    .prepare(
      `SELECT ${ctx.projection} FROM journal_items
       WHERE ${VISIBLE_MESSAGE_WHERE}${ctx.floorClause}${afterClause}
       ORDER BY sequence ASC, sequence_index ASC, ordinal ASC LIMIT ?`
    )
    .all(
      ctx.args.lanySessionId,
      ctx.header.epoch,
      ...ctx.floorParams,
      ...(afterSequence === null ? [] : [afterSequence]),
      OPENCODE_CAPTURE_RECORD_LIMIT + 1
    )
  if (rows.length > OPENCODE_CAPTURE_RECORD_LIMIT) {
    throw new Error(
      `Lany Agent journal capture exceeded ${OPENCODE_CAPTURE_RECORD_LIMIT} messages; no partial read was published.`
    )
  }
  for (const raw of rows) {
    const record = asRecord(raw)
    updateLanyJournalPrefixHash(hasher, record)
    const decoded = ctx.decodeRow(record)
    for (const message of decoded ? transcriptMessagesFromDecodedMessage(decoded) : []) {
      ctx.sink.push(message)
    }
  }
}

/** Append and replace describe the same visible messages, so both build metadata from them alike. */
function visibleSession(ctx: CaptureContext): AiVaultSession | null {
  const { args, header } = ctx
  const accumulator = createJournalAccumulator(args, header)
  accumulator.messageCount = ctx.messageCount
  populatePreviewMetadata({
    db: ctx.db,
    lanySessionId: args.lanySessionId,
    visible: ctx,
    projection: ctx.projection,
    fullFirstUserPrompt: false,
    accumulator,
    decodeRow: ctx.decodeRow
  })
  const finalized = finalizeSession(accumulator, args.platform)
  return finalized && { ...finalized, resumeCommand: '' }
}

function captureLanyJournalSessionInSnapshot(
  db: SyncDatabase,
  args: LanyJournalCaptureArgs,
  sink: TranscriptMessageSink
): LanyJournalCaptureOutcome {
  const visible = readLanyJournalVisibleMessages(db, {
    lanySessionId: args.lanySessionId,
    folderWorkspacePathsById: args.folderWorkspacePathsById
  })
  if (!visible) {
    return EMPTY_OUTCOME
  }
  const { header, contextFloor } = visible
  const hasTailTable = tableExists(db, 'journal_text_tail')
  const tailSeqColumn = buildTailSeqColumn(hasTailTable)
  const ctx: CaptureContext = {
    ...visible,
    db,
    args,
    sink,
    tailSeqColumn,
    projection: `item_id, sequence, sequence_index, ordinal, revision, payload_json${tailSeqColumn}`,
    decodeRow: buildRowDecoder(db, hasTailTable, args.lanySessionId, header.epoch)
  }
  const resume = args.resume
  // The hash covers epoch and /clear floor, so a fork or new /clear mismatches and replaces every visible message.
  const verifiedPrefix = resume ? verifyLanyJournalPrefixHash({ ...ctx, resume }) : null
  const afterSequence = verifiedPrefix && resume ? resume.afterSequence : null
  const hasher = verifiedPrefix ?? createLanyJournalPrefixHasher(header.epoch, contextFloor)
  streamVisibleMessages(ctx, hasher, afterSequence)
  const session = visibleSession(ctx)
  if (!session) {
    return EMPTY_OUTCOME
  }
  return {
    session,
    mode: afterSequence === null ? 'replace' : 'append',
    committedSequence: header.headerLastSequence,
    prefixHash: hasher.digest('hex')
  }
}

export function captureLanyJournalSqliteSession(
  args: LanyJournalCaptureArgs
): LanyJournalCaptureValue {
  if (!existsSync(args.dbPath)) {
    return { ...EMPTY_OUTCOME, messages: [] }
  }
  const { result, messages } = captureWithTextBudget('Lany Agent journal', (sink) =>
    readOpenCodeDatabase({
      dbPath: args.dbPath,
      read: (db) =>
        timedSqliteStatement(args.onSnapshot, () => {
          db.exec('BEGIN')
          try {
            return captureLanyJournalSessionInSnapshot(db, args, sink)
          } finally {
            db.exec('ROLLBACK')
          }
        })
    })
  )
  return { ...result, messages }
}
