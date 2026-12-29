import { useCallback, useMemo, useState } from 'react'
import type { HomeBotRow } from '../bots/home-bot-rows'

export type AlmaBotRow = Extract<HomeBotRow, { kind: 'bot' }>

const PERSONAL_BOT_PATTERN = /个人助手|personal|assistant|主助手/i

/**
 * Picks the primary Bot for Alma Personal Home:
 * 1. User's explicit selection (if still present)
 * 2. Live bot named like a Personal Assistant ("个人助手" / "Personal" / "Assistant")
 * 3. First live bot
 * 4. First bot (including offline kept copy)
 */
export function selectPrimaryAlmaBot(
  rows: readonly HomeBotRow[],
  selectedKey: string | null
): { primaryBot: AlmaBotRow | null; botRows: readonly AlmaBotRow[] } {
  const botRows = rows.filter((row): row is AlmaBotRow => row.kind === 'bot')
  if (botRows.length === 0) {
    return { primaryBot: null, botRows }
  }
  if (selectedKey) {
    const picked = botRows.find((row) => row.key === selectedKey)
    if (picked) {
      return { primaryBot: picked, botRows }
    }
  }
  const liveBots = botRows.filter((row) => !row.offline)
  const personalLive = liveBots.find((row) => PERSONAL_BOT_PATTERN.test(row.title))
  if (personalLive) {
    return { primaryBot: personalLive, botRows }
  }
  if (liveBots[0]) {
    return { primaryBot: liveBots[0], botRows }
  }
  const personalAny = botRows.find((row) => PERSONAL_BOT_PATTERN.test(row.title))
  return { primaryBot: personalAny ?? botRows[0] ?? null, botRows }
}

export function useAlmaPrimaryBot(rows: readonly HomeBotRow[]) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const { primaryBot, botRows } = useMemo(
    () => selectPrimaryAlmaBot(rows, selectedKey),
    [rows, selectedKey]
  )
  const selectBot = useCallback((row: AlmaBotRow) => {
    setSelectedKey(row.key)
  }, [])
  return { primaryBot, botRows, selectBot }
}
