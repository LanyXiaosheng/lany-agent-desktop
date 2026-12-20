import { expect, it } from 'vitest'
import { chatHistoryDeletionUpdates } from './workspace-chat-history-settings'

const both = {
  deleteLanyChatsWithWorkspace: true,
  deleteAgentTranscriptsWithWorkspace: true,
  deleteChatHistoryWithWorkspace: true
}
const lanyOnly = {
  deleteLanyChatsWithWorkspace: true,
  deleteAgentTranscriptsWithWorkspace: false,
  deleteChatHistoryWithWorkspace: false
}

it('keeps the parts a whole-settings write names, and follows an older client’s combined switch', () => {
  // Writing the current settings back changes nothing.
  expect(chatHistoryDeletionUpdates(lanyOnly, lanyOnly)).toEqual(lanyOnly)
  // An older client's switch sets both parts, alone or beside parts it echoed back stale.
  expect(chatHistoryDeletionUpdates(both, { deleteChatHistoryWithWorkspace: false })).toEqual({
    deleteLanyChatsWithWorkspace: false,
    deleteAgentTranscriptsWithWorkspace: false,
    deleteChatHistoryWithWorkspace: false
  })
  expect(
    chatHistoryDeletionUpdates(lanyOnly, { ...lanyOnly, deleteChatHistoryWithWorkspace: true })
  ).toEqual(both)
  // One part changes alone; the combined switch mirrors "both on".
  expect(chatHistoryDeletionUpdates(both, { deleteAgentTranscriptsWithWorkspace: false })).toEqual(
    lanyOnly
  )
  expect(chatHistoryDeletionUpdates(lanyOnly, {})).toEqual({})
})
