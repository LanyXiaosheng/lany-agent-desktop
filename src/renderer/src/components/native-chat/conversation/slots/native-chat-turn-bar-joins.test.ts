import { describe, expect, it } from 'vitest'
import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import type { NativeChatTurnDiff } from '../../../../../../shared/native-chat/tools/native-chat-turn-diffs'
import { buildNativeChatTranscriptSlots } from './native-chat-transcript-slots'
import { nativeChatBarDrawsJoin } from './native-chat-turn-bar-joins'

let clock = 0
const row = (
  id: string,
  role: NativeChatMessage['role'],
  text: string,
  presentation?: 'compaction'
): NativeChatMessage => ({
  id,
  role,
  source: 'transcript',
  timestamp: (clock += 1),
  blocks: [{ type: 'text', text, ...(presentation ? { presentation } : {}) }]
})

const prompt = (id: string) => row(id, 'user', 'Tidy up the date helpers.')
const compaction = (id: string) => row(id, 'system', 'Context compacted', 'compaction')
const reply = (id: string) => row(id, 'assistant', 'Done, six tests added.')
const work = (id: string): NativeChatMessage => ({
  ...row(id, 'assistant', ''),
  blocks: [{ type: 'tool-call', name: 'Read', input: { file_path: 'src/dates.ts' } }]
})
const mail = (id: string): NativeChatMessage => ({
  ...row(id, 'user', '大肥鱼 Side chat failed: 群组'),
  from: {
    kind: 'agent',
    senders: [
      {
        party: { address: 'term_fish', terminalHandle: 'term_fish', lanySessionId: null },
        name: '大肥鱼',
        relation: 'worker'
      }
    ],
    orchestration: { message: 'mail-notice', mailbox: 'term_fish', dispatchId: null, messages: [] }
  }
})
const errorCard = (id: string): NativeChatMessage => ({
  ...row(id, 'system', ''),
  blocks: [{ type: 'text', text: 'Authentication Fails, Your api key is invalid.', tone: 'error' }]
})

const emptyDiff: NativeChatTurnDiff = { files: [], added: 0, removed: 0, truncated: false }

/** A turn keyed by its prompt's id draws its settled bar under that prompt; any other key draws
 *  it above the turn's first row. */
function slotsOf(
  messages: NativeChatMessage[],
  turnKeys: (string | undefined)[],
  {
    spacingScale = 1,
    diffTurn,
    open = false,
    bar = true,
    botChat = false
  }: {
    spacingScale?: number
    diffTurn?: string
    open?: boolean
    bar?: boolean
    botChat?: boolean
  } = {}
) {
  const namedTurnKeys = turnKeys.filter((turnKey): turnKey is string => turnKey !== undefined)
  const completedByTurn = bar
    ? Object.fromEntries(
        [...new Set(namedTurnKeys)].map((turnKey) => [
          turnKey,
          { startedAt: 1, thinking: false, workedSeconds: 7 }
        ])
      )
    : {}
  return buildNativeChatTranscriptSlots({
    messages,
    turnKeys,
    liveTurnKey: undefined,
    receipts: new Map(),
    turnStatuses: { active: null, completedByTurn },
    turnDiffs: new Map(diffTurn ? [[diffTurn, emptyDiff]] : []),
    // Settled turns fold their work until opened.
    expandedTurnKeys: new Set(open ? namedTurnKeys : []),
    isWorking: false,
    lifecycleWorking: false,
    botChat,
    typography: { lineHeightPx: 22, charsPerLine: 96, spacingScale }
  })
}

function barJoinsById(slots: ReturnType<typeof slotsOf>): Record<string, boolean> {
  return Object.fromEntries(
    slots.flatMap((slot) =>
      slot.kind === 'message' && slot.status !== undefined
        ? [[slot.message.id, slot.barJoinsBelow === true]]
        : []
    )
  )
}

function estimateOf(slots: ReturnType<typeof slotsOf>, id: string): number {
  const slot = slots.find(
    (candidate) => candidate.kind === 'message' && candidate.message.id === id
  )
  return slot!.estimatedHeight
}

function barJoinsAboveById(slots: ReturnType<typeof slotsOf>): Record<string, boolean> {
  return Object.fromEntries(
    slots.flatMap((slot) =>
      slot.kind === 'message' && slot.status !== undefined
        ? [[slot.message.id, slot.barJoinsAbove === true]]
        : []
    )
  )
}

describe('a turn bar right above a compaction row', () => {
  it('meets the compaction row its turn draws right under it, not the agent words of another turn', () => {
    const messages = [prompt('p1'), compaction('c1'), prompt('p2'), reply('r2')]
    const slots = slotsOf(messages, ['p1', 'p1', 'p2', 'p2'])
    expect(barJoinsById(slots)).toEqual({ p1: true, p2: false })
  })

  it('meets nothing when the agent replies before compacting', () => {
    const slots = slotsOf([prompt('p1'), reply('r1'), compaction('c1')], ['p1', 'p1', 'p1'])
    expect(barJoinsById(slots)).toEqual({ p1: false })
  })

  it('meets every compaction when a chat compacts again and again', () => {
    const messages = [prompt('p1'), compaction('c1'), prompt('p2'), compaction('c2')]
    const slots = slotsOf(messages, ['p1', 'p1', 'p2', 'p2'])
    expect(barJoinsById(slots)).toEqual({ p1: true, p2: true })
  })

  it('meets its own compaction row in a turn the agent opened, but the bar above that turn does not', () => {
    // The agent compacted on its own after p1's turn: its bar draws above its compaction row,
    // so what follows p1's bar is that bar, not the compaction row.
    const slots = slotsOf([prompt('p1'), compaction('c1'), reply('r1')], ['p1', 'auto', 'auto'])
    expect(barJoinsById(slots)).toEqual({ p1: false, c1: true })
  })

  it("meets nothing when the turn's diff is drawn between its bar and the compaction row", () => {
    // c1 opens a turn keyed by itself, so its bar draws under it and p1's diff sits under p1's bar.
    const messages = [prompt('p1'), compaction('c1')]
    expect(barJoinsById(slotsOf(messages, ['p1', 'c1'])).p1).toBe(true)
    expect(barJoinsById(slotsOf(messages, ['p1', 'c1'], { diffTurn: 'p1' })).p1).toBe(false)
  })

  it("shortens the bar row's estimate by the bar's 8px overhang, scaled with spacing", () => {
    const turnKeys = ['p1', 'p1']
    const plainNote = row('c1', 'system', 'Context compacted')
    for (const [spacingScale, pull] of [
      [1, 8],
      [1.5, 12]
    ]) {
      const pulled = estimateOf(
        slotsOf([prompt('p1'), compaction('c1')], turnKeys, { spacingScale }),
        'p1'
      )
      const whole = estimateOf(slotsOf([prompt('p1'), plainNote], turnKeys, { spacingScale }), 'p1')
      expect(whole - pulled).toBe(pull)
    }
  })
})

describe('a turn bar right above a work row', () => {
  it("joins the turn's first work row under it, not its reply", () => {
    const open = { open: true }
    expect(barJoinsById(slotsOf([prompt('p1'), work('w1')], ['p1', 'p1'], open))).toEqual({
      p1: true
    })
    expect(barJoinsById(slotsOf([prompt('p1'), reply('r1')], ['p1', 'p1'], open))).toEqual({
      p1: false
    })
  })

  it('joins its own first work row in a turn the agent opened', () => {
    const slots = slotsOf(
      [prompt('p1'), reply('r1'), work('w2'), reply('r2')],
      ['p1', 'p1', 'auto', 'auto'],
      { open: true }
    )
    expect(barJoinsById(slots)).toEqual({ p1: false, w2: true })
    // Its work still ends a block above the reply, as it does under a prompt's bar.
    const w2 = slots.find((slot) => slot.kind === 'message' && slot.message.id === 'w2')
    expect(w2?.kind === 'message' && w2.endsBlock).toBe(true)
  })
})

describe('a turn bar right under a one-line row', () => {
  it("joins the agent mail its turn opens on, not a person's prompt bubble", () => {
    expect(barJoinsAboveById(slotsOf([mail('m1')], ['m1']))).toEqual({ m1: true })
    expect(barJoinsAboveById(slotsOf([prompt('p1')], ['p1']))).toEqual({ p1: false })
  })

  it('keeps the small gap above by pulling the row up 8px, scaled with spacing', () => {
    // Without the join the bar would sit the 16px block gap below the mail row, not the 8px above.
    for (const spacingScale of [1, 1.5]) {
      const withBar = estimateOf(slotsOf([mail('m1')], ['m1'], { spacingScale }), 'm1')
      const withoutBar = estimateOf(
        slotsOf([mail('m1')], ['m1'], { spacingScale, bar: false }),
        'm1'
      )
      expect(withBar - withoutBar).toBe(24 * spacingScale + 16 - 8 * spacingScale)
    }
  })
})

describe('a turn bar right above a boxed error notice card', () => {
  it('meets the error card its own turn ends on, not one drawn for another turn', () => {
    expect(barJoinsById(slotsOf([prompt('p1'), errorCard('e1')], ['p1', 'p1']))).toEqual({
      p1: true
    })
    expect(barJoinsById(slotsOf([prompt('p1'), errorCard('e1')], ['p1', 'p2'])).p1).toBe(false)
  })

  it('shortens the bar row estimate by its 8px overhang, scaled with spacing', () => {
    for (const spacingScale of [1, 1.5]) {
      const pulled = estimateOf(
        slotsOf([prompt('p1'), errorCard('e1')], ['p1', 'p1'], { spacingScale }),
        'p1'
      )
      const whole = estimateOf(
        slotsOf([prompt('p1'), reply('r1')], ['p1', 'p1'], { spacingScale }),
        'p1'
      )
      expect(whole - pulled).toBe(8 * spacingScale)
    }
  })

  it('closes a failed turn the mail line, its bar and the error card into one compact group', () => {
    const slots = slotsOf([mail('m1'), errorCard('e1')], ['m1', 'm1'])
    expect(barJoinsAboveById(slots)).toEqual({ m1: true })
    expect(barJoinsById(slots)).toEqual({ m1: true })
    // The 28px mail row, 24px bar and 16px gap, less the 8px pulled at each side.
    expect(estimateOf(slots, 'm1')).toBe(28 + 24 + 16 - 8 - 8)
  })
})

describe('a turn bar in a bot chat', () => {
  it('heads the reply or update row under it, where other chats keep the block gap', () => {
    const replySlots = (botChat: boolean) =>
      slotsOf([prompt('p1'), reply('r1')], ['p1', 'p1'], { botChat })
    // A bot's background update row draws with no turn of its own, so it tests the join past a
    // turnKey mismatch (an agent mail is an update row).
    const updateSlots = (botChat: boolean) =>
      slotsOf([prompt('p1'), mail('u1'), reply('r1')], ['p1', undefined, 'p1'], { botChat })
    expect(barJoinsById(replySlots(true))).toEqual({ p1: true })
    expect(barJoinsById(updateSlots(true))).toEqual({ p1: true })
    expect(barJoinsById(replySlots(false))).toEqual({ p1: false })
    expect(barJoinsById(updateSlots(false))).toEqual({ p1: false })
    expect(estimateOf(replySlots(false), 'p1') - estimateOf(replySlots(true), 'p1')).toBe(8)
  })

  it('keeps the block gap to a row another turn opens', () => {
    const slots = slotsOf([prompt('p1'), prompt('p2'), reply('r2')], ['p1', 'p2', 'p2'], {
      botChat: true
    })
    expect(barJoinsById(slots)).toEqual({ p1: false, p2: true })
  })
})

describe('where a joined bar draws its join', () => {
  const clear = { newRowsMarkerBelow: false, timedRowsBelow: false }
  const barriers = [
    { newRowsMarkerBelow: true, timedRowsBelow: false },
    { newRowsMarkerBelow: false, timedRowsBelow: true }
  ]

  it('always draws it above its own row, whatever is drawn after that row', () => {
    const above = { barJoinsBelow: true, statusAbove: true, drawsMessage: true }
    for (const between of [clear, ...barriers]) {
      expect(nativeChatBarDrawsJoin(above, between)).toBe(true)
    }
  })

  it('draws it from a row ending on its bar only with nothing drawn before the next row', () => {
    const barOnly = { barJoinsBelow: true, statusAbove: true, drawsMessage: false }
    const underPrompt = { barJoinsBelow: true, statusAbove: false, drawsMessage: true }
    for (const slot of [barOnly, underPrompt]) {
      expect(nativeChatBarDrawsJoin(slot, clear)).toBe(true)
      for (const between of barriers) {
        expect(nativeChatBarDrawsJoin(slot, between)).toBe(false)
      }
    }
  })
})
