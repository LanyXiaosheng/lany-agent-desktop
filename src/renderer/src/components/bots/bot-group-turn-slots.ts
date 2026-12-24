import { shallow } from '@/store/shallow'
import type { NativeChatTranscriptSlot } from '../native-chat/conversation/slots/native-chat-transcript-slots'

// The transcript builds new slots on each update. Preserve finished rows when every field matches.
export function createBotGroupTurnSlots() {
  let previous: NativeChatTranscriptSlot[] = []
  return (slots: readonly NativeChatTranscriptSlot[]): NativeChatTranscriptSlot[] => {
    const rows: NativeChatTranscriptSlot[] = []
    for (const slot of slots) {
      // A room turn draws its status in its own header.
      const row = slot.kind === 'message' && slot.status ? { ...slot, status: undefined } : slot
      // A folded row that carried only the turn's bar draws nothing once the header has that bar;
      // left in, its empty row still takes a gap above the first row the turn draws.
      if (
        row.kind === 'message' &&
        row.status === undefined &&
        !row.drawsMessage &&
        row.receipt === undefined &&
        row.turnDiff === undefined &&
        row.openedPullRequests === undefined
      ) {
        continue
      }
      const prior = previous[rows.length]
      rows.push(prior && shallow(prior, row) ? prior : row)
    }
    previous = rows
    return previous
  }
}
