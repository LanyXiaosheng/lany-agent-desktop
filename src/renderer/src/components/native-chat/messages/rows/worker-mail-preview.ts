import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import type { OrchestrationSessionWorker } from '../../../../../../shared/orchestration-session-workers'
import { sessionWorkerActivityBadge } from '../../../../../../shared/orchestration/workers/worker-activity-badge'
import {
  orchestrationMailType,
  type FoldedMailCardModel
} from '../../../../../../shared/agent-session/view/messages/folded-mail-card'
import type { Translate } from '@/i18n/use-translate'

export type WorkerMailTone = 'warning' | 'error' | 'success'

export function workerMailPreview(
  subject: string,
  t: Translate
): { text: string; tone: WorkerMailTone } | null {
  switch (subject) {
    case 'Worker stopped without reporting':
    case 'Worker exited without reporting':
      return {
        text: t(
          'components.native-chat.agentMessage.unreported',
          'Stopped without reporting a result'
        ),
        tone: 'warning'
      }
    case 'Worker stopped on an error without reporting':
      return {
        text: t(
          'components.native-chat.agentMessage.errorWithoutReport',
          'Stopped on an error without reporting a result'
        ),
        tone: 'error'
      }
    case 'Worker failed on an error':
      return {
        text: t('components.native-chat.agentMessage.workerFailed', 'Worker failed'),
        tone: 'error'
      }
    case 'Worker timed out':
      return {
        text: t('components.native-chat.agentMessage.workerTimedOut', 'Worker timed out'),
        tone: 'error'
      }
    default:
      return null
  }
}

export function workerMailBadge(worker: OrchestrationSessionWorker) {
  return worker.state === 'failed' ? 'failed' : sessionWorkerActivityBadge(worker)
}

export function singleWorkerPreview(
  message: NativeChatMessage,
  line: string,
  completed: boolean,
  t: Translate
): { text: string; tone: WorkerMailTone } | null {
  const mail = message.from?.orchestration
  if (mail?.message !== 'mail-notice' || !line) {
    return null
  }
  const status = workerMailPreview(line, t)
  const subject = mail.messages[0]?.content?.subject
  const block = message.blocks[0]
  if (
    status ||
    !completed ||
    !subject ||
    block?.type !== 'text' ||
    orchestrationMailType(block.text, subject[0]) !== 'worker_done'
  ) {
    return status
  }
  return {
    text: t('components.native-chat.agentMessage.workerCompleted', 'Completed · {{result}}', {
      result: line
    }),
    tone: 'success'
  }
}

export function foldedWorkerPreview(
  folded: FoldedMailCardModel,
  showStatus: boolean,
  t: Translate
) {
  if (!folded.singleSender || !folded.firstSubject) {
    return { text: '', tone: undefined }
  }
  const status = showStatus ? workerMailPreview(folded.firstSubject, t) : null
  const text = t(
    'components.native-chat.agentMessage.foldedSinglePreview',
    '{{subject}}, and {{more}} more',
    {
      subject: status?.text ?? folded.firstSubject,
      more: folded.moreMessageCount
    }
  )
  return { text, tone: status?.tone }
}
