// @vitest-environment happy-dom
import { createRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { BotGroupTurn as Turn } from '../../../../shared/bots/bot-group'
import { BotGroupTurn } from './BotGroupTurn'
import { BotGroupTranscriptRows } from './bot-group-transcript-rows'

const turn: Turn = {
  operationId: 'room-op',
  botId: 'bot-1',
  botName: 'Triage',
  avatar: null,
  agent: 'claude',
  sessionId: 'bot-group-member-1',
  frozenItems: []
}

afterEach(() => {
  cleanup()
})

function renderTurn(shown: Turn) {
  return render(
    <TooltipProvider>
      <BotGroupTurn
        hostId="local"
        turn={shown}
        files={null}
        roomLinks={{ onLinkClick: undefined, request: () => {}, rootRef: createRef() }}
        roomRows={new BotGroupTranscriptRows()}
        tabId="room-tab"
        isVisible
        onStop={() => {}}
        onReply={() => {}}
        scrollMessageToTop={() => {}}
      />
    </TooltipProvider>
  )
}

it('renders the member pixel companion sigil when the turn carries a mascot avatar', () => {
  const view = renderTurn({ ...turn, avatar: 'mascot:A1', avatarOutfit: 'tie' })
  expect(view.container.querySelector('[data-lany-sigil="orbit"]')).not.toBeNull()
})
