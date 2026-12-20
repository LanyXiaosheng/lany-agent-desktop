const LANY_JOURNAL_SESSION_MARKER = '#lany-journal:'

export function buildLanyJournalSessionPath(dbPath: string, lanySessionId: string): string {
  return `${dbPath}${LANY_JOURNAL_SESSION_MARKER}${lanySessionId}`
}

export function splitLanyJournalSessionPath(
  filePath: string
): { dbPath: string; lanySessionId: string } | null {
  const index = filePath.lastIndexOf(LANY_JOURNAL_SESSION_MARKER)
  if (index <= 0) {
    return null
  }
  const dbPath = filePath.slice(0, index)
  const lanySessionId = filePath.slice(index + LANY_JOURNAL_SESSION_MARKER.length)
  if (
    !lanySessionId ||
    lanySessionId.includes('/') ||
    lanySessionId.includes('\\') ||
    lanySessionId.includes('#')
  ) {
    return null
  }
  return { dbPath, lanySessionId }
}

export function isLanyJournalSessionPath(filePath: string): boolean {
  return splitLanyJournalSessionPath(filePath) !== null
}
