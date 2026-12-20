// Exit 0 means JSON was printed; read its outcome. Exit 64 is invalid input, 1 is failure without exit proof.
import {
  LANYD_CANCEL_MANAGED_STOP_FLAG,
  LANYD_COMPLETE_MANAGED_STOP_FLAG,
  LANYD_MANAGED_STOP_REQUEST_FILE_FLAG,
  LanydManagedStopRequestSchema,
  type LanydManagedStopCancellation,
  type LanydManagedStopCompletion,
  type LanydManagedStopRequest
} from '../../../../shared/remote-runtime/lanyd-lifecycle/lanyd-stop-request'
import { cancelLanydManagedStop } from './lanyd-managed-stop-cancellation'
import { readLanydCompletedStopReceipt } from './lanyd-completed-stop-receipt'
import { readLanydManagedStopRequest } from './lanyd-managed-stop-request'
import { ZodError } from 'zod'
import {
  completeLanydManagedStop,
  type LanydManagedStopCompletionOptions
} from './lanyd-managed-stop-completion'

export async function runLanydManagedStopCommand(
  argv: readonly string[],
  options: LanydManagedStopCompletionOptions = {}
): Promise<LanydManagedStopCompletion> {
  const request = parseRequestArgument(argv, LANYD_COMPLETE_MANAGED_STOP_FLAG)
  const verdict = await completeLanydManagedStop(request, options)
  const retirement =
    verdict === 'exited' && request.retireIdleDaemon
      ? readLanydCompletedStopReceipt(request)?.retirement
      : undefined
  const completion: LanydManagedStopCompletion = {
    ...request,
    kind: 'lanyd_managed_stop_completion',
    verdict,
    receiptPersisted: verdict === 'exited',
    ...(retirement ? { retirement } : {})
  }
  process.stdout.write(`${JSON.stringify(completion)}\n`)
  return completion
}

export function runLanydManagedStopCancelCommand(
  argv: readonly string[]
): LanydManagedStopCancellation {
  const request = parseRequestArgument(argv, LANYD_CANCEL_MANAGED_STOP_FLAG)
  const cancellation: LanydManagedStopCancellation = {
    ...request,
    kind: 'lanyd_managed_stop_cancellation',
    outcome: cancelLanydManagedStop(request)
  }
  process.stdout.write(`${JSON.stringify(cancellation)}\n`)
  return cancellation
}

function parseRequestArgument(argv: readonly string[], flag: string): LanydManagedStopRequest {
  if (argv[0] !== flag) {
    throw new Error('lanyd_managed_stop_invalid_arguments')
  }
  if (argv[1] === LANYD_MANAGED_STOP_REQUEST_FILE_FLAG) {
    if (argv.length !== 3 || !argv[2]) {
      throw new Error('lanyd_managed_stop_invalid_arguments')
    }
    return readLanydManagedStopRequest(argv[2])
  }
  if (argv.length !== 2 || !argv[1]) {
    throw new Error('lanyd_managed_stop_invalid_arguments')
  }
  return LanydManagedStopRequestSchema.parse(JSON.parse(argv[1]))
}

export const LANYD_MANAGED_STOP_EXIT_VERDICT = 0
export const LANYD_MANAGED_STOP_EXIT_FAILED = 1
export const LANYD_MANAGED_STOP_EXIT_USAGE = 64

export async function runLanydManagedStopCommandAndExit(argv: readonly string[]): Promise<void> {
  let code = LANYD_MANAGED_STOP_EXIT_VERDICT
  try {
    if (argv[0] === LANYD_CANCEL_MANAGED_STOP_FLAG) {
      runLanydManagedStopCancelCommand(argv)
    } else {
      await runLanydManagedStopCommand(argv)
    }
  } catch (error) {
    console.error('lanyd: managed stop failed:', error)
    code =
      error instanceof ZodError ||
      error instanceof SyntaxError ||
      (error instanceof Error && error.message === 'lanyd_managed_stop_invalid_arguments')
        ? LANYD_MANAGED_STOP_EXIT_USAGE
        : LANYD_MANAGED_STOP_EXIT_FAILED
  }
  // Drain stdout before exit: callers read the result to EOF.
  process.stdout.write('', () => process.exit(code))
}
