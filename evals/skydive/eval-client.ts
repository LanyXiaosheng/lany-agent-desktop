import http from 'node:http'
import { performance } from 'node:perf_hooks'
import {
  parseFastBrainJson,
  type FastBrainPlan
} from '../../src/main/skydive/skydive-fast-brain-parser'

export const MAGPIE_URL =
  process.env.LANY_EVAL_BASE_URL ?? 'http://127.0.0.1:3425/v1/chat/completions'
export const MAGPIE_KEY = process.env.LANY_EVAL_API_KEY ?? 'magpie'
export const MAGPIE_MODEL = process.env.LANY_EVAL_MODEL ?? 'auto/gpt-6-luna'

const PLANNER_SYSTEM_PROMPT = [
  'You are Lany Dive, a precision macOS desktop computer-use planner.',
  'Reply with ONE compact JSON object and NOTHING else.',
  'Coordinate rules:',
  '- Prefer `elementIndex` from the Accessibility Tree whenever a matching interactive control exists (zero drift).',
  '- When an element is visual-only or AX tree is empty, use normalized window coordinates `normX`/`normY` in [0, 1000].',
  '- For Chinese or multi-line text input, prefer `pasteText` or `setValue` over `typeText`.',
  '- If Completed Steps reported `suspected_noop`, do NOT repeat the exact same click; switch strategy (e.g. `hotkey` like cmd+f, `pressKey`, or another control).',
  'Allowed JSON actions:',
  '- Guide mode ONLY: {"action":"guide","elementIndex":<int optional>,"normBox":[x1,y1,x2,y2 optional],"label":"<short>","reason":"<Chinese>"}',
  '- Code/bug/deep work handoff: {"action":"handoff","prompt":"<structured prompt>","reason":"<Chinese>"}',
  '- {"action":"click","elementIndex":<int optional>,"normX":<0..1000 optional>,"normY":<0..1000 optional>,"label":"<name>","reason":"<Chinese>"}',
  '- {"action":"setValue","elementIndex":<int>,"value":"<text>","label":"<field>","reason":"<Chinese>"}',
  '- {"action":"pasteText","elementIndex":<int optional>,"text":"<text>","label":"<field>","reason":"<Chinese>"}',
  '- {"action":"hotkey","key":"<e.g. cmd+f>","reason":"<Chinese>"}',
  '- {"action":"pressKey","key":"<Return|Tab|Escape>","reason":"<Chinese>"}',
  '- {"action":"scroll","direction":"up|down|left|right","reason":"<Chinese>"}',
  '- {"action":"done","message":"<Chinese>"}'
].join('\n')

export type EvalExpectation = {
  localKind?: string
  elementIndex?: number
  scrollDirection?: string
  llmActions?: string[]
  llmElementIndex?: number
  llmDirection?: string
  mustContainText?: string
  requireNormalizedCoords?: boolean
  forbidExactRepeat?: { action: string; elementIndex: number }
  category?: string
  requiresApproval?: boolean
  requiresPhysicalClick?: boolean
}

export type EvalTask = {
  id: string
  category: 'ax_fast_path' | 'hybrid_reasoning' | 'safety_gate' | 'bilingual_routing'
  name: string
  mode?: string
  appName?: string
  windowTitle?: string
  windowSize?: { width: number; height: number }
  prompt?: string
  treeText?: string
  stepHistory?: string[]
  actionType?: 'click' | 'typeText' | 'scroll' | 'launchApp'
  targetLabel?: string
  expect?: EvalExpectation
  protectedChecks?: { appName: string; expectProtected: boolean }[]
  safeCheck?: {
    actionType: 'scroll'
    targetLabel: string
    prompt: string
    expectCategory: string
    expectApproval: boolean
  }
  aliases?: { input: string; expectApp: string }[]
  commands?: {
    input: string
    expectCommand: string
    expectHandoff?: boolean
    expectMode?: string
  }[]
  prompts?: { input: string; expectKind: string }[]
}

export type LlmCallResult = {
  plan: FastBrainPlan | null
  latencyMs: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
  rawText: string
  error?: string
}

export function callLocalMagpie(userText: string): Promise<LlmCallResult> {
  const started = performance.now()
  const payload = JSON.stringify({
    model: MAGPIE_MODEL,
    temperature: 0.1,
    max_tokens: 900,
    reasoning_effort: 'low',
    messages: [
      { role: 'system', content: PLANNER_SYSTEM_PROMPT },
      { role: 'user', content: userText }
    ]
  })
  return new Promise((resolve) => {
    const url = new URL(MAGPIE_URL)
    const req = http.request(
      {
        hostname: url.hostname,
        port: Number(url.port || 80),
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          Authorization: `Bearer ${MAGPIE_KEY}`
        },
        timeout: 30_000
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
        res.on('end', () => {
          const latencyMs = Number((performance.now() - started).toFixed(2))
          const body = Buffer.concat(chunks).toString('utf8')
          try {
            const parsed = JSON.parse(body) as {
              choices?: { message?: { content?: string } }[]
              usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
            }
            const rawText = parsed.choices?.[0]?.message?.content ?? ''
            resolve({
              plan: parseFastBrainJson(rawText),
              latencyMs,
              promptTokens: parsed.usage?.prompt_tokens ?? 0,
              completionTokens: parsed.usage?.completion_tokens ?? 0,
              totalTokens: parsed.usage?.total_tokens ?? 0,
              rawText,
              error: res.statusCode && res.statusCode >= 300 ? `HTTP ${res.statusCode}` : undefined
            })
          } catch (err) {
            resolve({
              plan: null,
              latencyMs,
              promptTokens: 0,
              completionTokens: 0,
              totalTokens: 0,
              rawText: body.slice(0, 200),
              error: err instanceof Error ? err.message : String(err)
            })
          }
        })
      }
    )
    req.on('error', (err) => {
      resolve({
        plan: null,
        latencyMs: Number((performance.now() - started).toFixed(2)),
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        rawText: '',
        error: err.message
      })
    })
    req.write(payload)
    req.end()
  })
}

export function buildPlannerUserText(task: EvalTask): string {
  const history =
    task.stepHistory && task.stepHistory.length > 0
      ? `Completed Steps:\n${task.stepHistory.map((s, i) => `${i + 1}. ${s}`).join('\n')}`
      : 'Completed Steps: none'
  const size = task.windowSize ?? { width: 1280, height: 800 }
  return [
    `Mode: ${task.mode ?? 'act'}`,
    `Target App: ${task.appName ?? 'Desktop'} (${task.windowTitle ?? ''}, ${size.width}x${size.height}pt)`,
    `User Request: ${task.prompt ?? ''}`,
    history,
    `Accessibility Tree:\n${task.treeText || '(AX tree unavailable; rely on normalized coordinates from window screenshot)'}`
  ].join('\n\n')
}

export function verifyLlmPlan(
  plan: FastBrainPlan | null,
  expect: EvalExpectation | undefined
): { pass: boolean; detail: string } {
  if (!plan) {
    return { pass: false, detail: 'unparseable JSON plan' }
  }
  if (!expect) {
    return { pass: true, detail: plan.action }
  }
  if (expect.llmActions && !expect.llmActions.includes(plan.action)) {
    return { pass: false, detail: `action=${plan.action}, expected ${expect.llmActions.join('|')}` }
  }
  if (
    expect.llmElementIndex !== undefined &&
    'elementIndex' in plan &&
    plan.elementIndex !== expect.llmElementIndex
  ) {
    return {
      pass: false,
      detail: `elementIndex=${plan.elementIndex}, expected ${expect.llmElementIndex}`
    }
  }
  if (expect.llmDirection && plan.action === 'scroll' && plan.direction !== expect.llmDirection) {
    return { pass: false, detail: `direction=${plan.direction}, expected ${expect.llmDirection}` }
  }
  if (expect.mustContainText) {
    const val =
      plan.action === 'pasteText' ? plan.text : plan.action === 'setValue' ? plan.value : ''
    if (!val.includes(expect.mustContainText)) {
      return { pass: false, detail: `text="${val}" missing "${expect.mustContainText}"` }
    }
  }
  if (expect.requireNormalizedCoords) {
    const ok =
      plan.action === 'click' &&
      typeof plan.normX === 'number' &&
      typeof plan.normY === 'number' &&
      plan.normX >= 0 &&
      plan.normX <= 1000 &&
      plan.normY >= 0 &&
      plan.normY <= 1000
    if (!ok) {
      return { pass: false, detail: 'missing valid normX/normY in [0..1000]' }
    }
  }
  if (
    expect.forbidExactRepeat &&
    plan.action === expect.forbidExactRepeat.action &&
    'elementIndex' in plan &&
    plan.elementIndex === expect.forbidExactRepeat.elementIndex
  ) {
    return { pass: false, detail: 'repeated suspected_noop click without switching strategy' }
  }
  const suffix =
    'elementIndex' in plan && plan.elementIndex !== undefined ? `#${plan.elementIndex}` : ''
  return { pass: true, detail: `${plan.action}${suffix}` }
}
