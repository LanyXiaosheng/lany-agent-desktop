import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { i18n } from '../../../../i18n/i18n'
import { workerMailFixture } from '../../../../../../shared/agent-session/orchestration-mail.test-fixture'
import type {
  NativeChatBlock,
  NativeChatMessage
} from '../../../../../../shared/native-chat/native-chat-types'
import { buildNativeChatTranscriptSlots } from '../../conversation/slots/native-chat-transcript-slots'
import { NativeChatTranscriptRow } from '../rows/NativeChatTranscriptRow'
import { NativeChatToolRun } from '../../tools/runs/NativeChatToolRun'
import { NativeChatAgentMessageCard } from '../rows/NativeChatAgentMessageCard'
import { NativeChatBotUpdateFold } from '../rows/NativeChatBotUpdateFold'
import { MessageRow } from '../rows/NativeChatMessageRow'

function system(id: string, block: NativeChatBlock): NativeChatMessage {
  return { id, role: 'system', source: 'transcript', timestamp: null, blocks: [block] }
}

function warning(id: string, text: string): NativeChatMessage {
  const head = JSON.stringify({ summary: text })
  return system(id, {
    type: 'text',
    tone: 'warning',
    text,
    providerFrame: {
      provider: 'codex',
      kind: 'notification:configWarning',
      payload: { head, byteLength: head.length, digest: 'fixture', truncated: false }
    }
  })
}

const ignored =
  'Codex is ignoring 2 unrecognized configuration settings. Check for typos or deprecated settings.\nuser (/example/.codex/config.toml): `network_access` is ignored.\nuser (/example/.codex/config.toml): `windows_wsl_setup_acknowledged` is ignored.'
const messages = [
  warning('config', ignored),
  warning(
    'features',
    'Under-development features enabled: chronicle. Under-development features are incomplete and may behave unpredictably.'
  ),
  warning('config-again', ignored),
  system('error', { type: 'text', text: '连接已中断，请检查网络后重试。', tone: 'error' })
]
const slots = buildNativeChatTranscriptSlots({
  messages,
  turnKeys: messages.map(() => undefined),
  liveTurnKey: undefined,
  receipts: new Map(),
  turnStatuses: { active: null, completedByTurn: {} },
  turnDiffs: new Map(),
  expandedTurnKeys: new Set(),
  isWorking: false,
  lifecycleWorking: false
})
const calls = Array.from({ length: 11 }, (_, index): NativeChatBlock[] => {
  const callId = String(index)
  const isError = index === 2 || index === 5
  return [
    {
      type: 'tool-call',
      name: index < 8 ? 'Bash' : 'Grep',
      input: index < 8 ? { command: `build ${index}` } : { pattern: 'render' },
      state: isError ? 'failed' : 'completed',
      callId
    },
    {
      type: 'tool-result',
      output: isError ? `Build ${index} failed: missing input` : 'OK',
      isError,
      callId
    }
  ]
}).flat()
const updates = [
  system('note', {
    type: 'text',
    text: 'Updated',
    presentation: 'bot-context',
    botContext: { botId: 'b1', changed: ['memory'] }
  }),
  system('request', {
    type: 'text',
    text: 'Sent',
    presentation: 'sent-session-request',
    sentSessionRequest: { purpose: 'handoff', recipient: '界面检查', subject: '核对截图' }
  })
]

function Diagnostics() {
  return (
    <div
      data-native-chat-root=""
      data-lany-bot-dialogue="dm"
      className="native-chat-appearance space-y-3 bg-chat-pane p-4"
    >
      {slots.map((slot) =>
        slot.kind === 'message' ? (
          <NativeChatTranscriptRow
            key={slot.message.id}
            slot={slot}
            context={{
              expandSignal: false,
              revealedDiff: null,
              taskListPredecessors: new Map(),
              expandedTurnIds: new Set(),
              onToggleExpandedTurn: () => {},
              onScrollMessageToTop: () => {},
              onRevealDiff: () => {}
            }}
          />
        ) : null
      )}
      <NativeChatToolRun blocks={calls} expandSignal={false} />
      <NativeChatToolRun blocks={calls.slice(0, 4)} expandSignal={false} />
      {['Worker stopped without reporting', 'Worker failed on an error'].map((subject) => {
        const mail = workerMailFixture(1)
        const from = {
          ...mail.from,
          senders: [{ ...mail.from.senders[0]!, name: '检查桌面端模型选择和全屏接管反馈' }]
        }
        return (
          <NativeChatAgentMessageCard
            key={subject}
            message={{
              ...mail,
              id: subject,
              from,
              blocks: [{ type: 'text', text: `${subject}\n\nWorker log` }]
            }}
            from={from}
            onRefolded={() => {}}
          />
        )
      })}
      <NativeChatBotUpdateFold
        updates={updates}
        renderUpdate={(message) => (
          <MessageRow message={message} expandSignal={false} onScrollMessageToTop={() => {}} />
        )}
      />
    </div>
  )
}

const diagnostics = {
  render: () => <Diagnostics />,
  interact: async () => {
    await i18n.changeLanguage('zh')
  }
}
export const wide = defineFixture({ width: 660, ...diagnostics })
export const narrow = defineFixture({ width: 320, ...diagnostics })
