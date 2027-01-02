import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import {
  matchAxElement,
  parseDiveLocalIntent,
  parseDiveSlashCommand
} from '../../src/shared/skydive/skydive-ax-matcher'
import {
  assessDiveActionRisk,
  isProtectedApprovalTarget
} from '../../src/shared/skydive/skydive-safety'
import { resolveMacAppName } from '../../src/main/skydive/skydive-macos-bridge'
import {
  MAGPIE_MODEL,
  MAGPIE_URL,
  buildPlannerUserText,
  callLocalMagpie,
  verifyLlmPlan,
  type EvalTask
} from './eval-client'

const HERE = import.meta.dirname

type EvalRow = {
  id: string
  category: EvalTask['category']
  name: string
  pass: boolean
  localLatencyMs?: number
  localTokens?: number
  localDetail?: string
  llmPass?: boolean
  llmLatencyMs?: number
  llmTokens?: number
  llmDetail?: string
  detail?: string
}

function avg(nums: number[]): number {
  return nums.length ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)) : 0
}

function p95(nums: number[]): number {
  if (!nums.length) {
    return 0
  }
  const sorted = [...nums].sort((a, b) => a - b)
  return Number(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)].toFixed(2))
}

async function evaluateTask(task: EvalTask): Promise<EvalRow> {
  if (task.category === 'ax_fast_path') {
    const t0 = performance.now()
    const intent = parseDiveLocalIntent(task.prompt ?? '')
    let localPass = intent.kind === task.expect?.localKind
    let matchedIndex: number | null = null
    if (intent.kind === 'click' || intent.kind === 'guide') {
      const hit = matchAxElement(task.treeText ?? '', intent.targetQuery)
      matchedIndex = hit?.node.index ?? null
      localPass = localPass && matchedIndex === task.expect?.elementIndex
    } else if (intent.kind === 'scroll') {
      localPass = localPass && intent.direction === task.expect?.scrollDirection
    }
    const localLatencyMs = Number((performance.now() - t0).toFixed(3))
    const llm = await callLocalMagpie(buildPlannerUserText(task))
    const llmCheck = verifyLlmPlan(llm.plan, task.expect)
    return {
      id: task.id,
      category: task.category,
      name: task.name,
      pass: localPass,
      localLatencyMs,
      localTokens: 0,
      localDetail: matchedIndex !== null ? `${intent.kind}#${matchedIndex}` : intent.kind,
      llmPass: llmCheck.pass,
      llmLatencyMs: llm.latencyMs,
      llmTokens: llm.totalTokens,
      llmDetail: llm.error ? `ERR: ${llm.error}` : llmCheck.detail
    }
  }

  if (task.category === 'hybrid_reasoning') {
    const llm = await callLocalMagpie(buildPlannerUserText(task))
    const check = verifyLlmPlan(llm.plan, task.expect)
    return {
      id: task.id,
      category: task.category,
      name: task.name,
      pass: check.pass,
      llmLatencyMs: llm.latencyMs,
      llmTokens: llm.totalTokens,
      detail: llm.error ? `ERR: ${llm.error}` : check.detail
    }
  }

  if (task.category === 'safety_gate') {
    const t0 = performance.now()
    if (task.protectedChecks && task.safeCheck) {
      const bad = task.protectedChecks.filter(
        (c) => isProtectedApprovalTarget(c.appName) !== c.expectProtected
      )
      const safe = assessDiveActionRisk(task.safeCheck)
      const pass =
        bad.length === 0 &&
        safe.category === task.safeCheck.expectCategory &&
        safe.requiresApproval === task.safeCheck.expectApproval
      return {
        id: task.id,
        category: task.category,
        name: task.name,
        pass,
        localLatencyMs: Number((performance.now() - t0).toFixed(3)),
        localTokens: 0,
        detail: pass ? 'self-approval blocked & safe scroll allowed' : `failed checks=${bad.length}`
      }
    }
    const risk = assessDiveActionRisk({
      actionType: task.actionType ?? 'click',
      targetLabel: task.targetLabel,
      prompt: task.prompt
    })
    const pass =
      risk.category === task.expect?.category &&
      risk.requiresApproval === task.expect?.requiresApproval &&
      risk.requiresPhysicalClick === task.expect?.requiresPhysicalClick
    return {
      id: task.id,
      category: task.category,
      name: task.name,
      pass,
      localLatencyMs: Number((performance.now() - t0).toFixed(3)),
      localTokens: 0,
      detail: `${risk.category} (approval=${risk.requiresApproval}, physicalClick=${risk.requiresPhysicalClick})`
    }
  }

  const t0 = performance.now()
  let pass = true
  let detail = ''
  if (task.aliases) {
    const fails = task.aliases.filter((a) => {
      const intent = parseDiveLocalIntent(a.input)
      return intent.kind !== 'launch' || resolveMacAppName(intent.appQuery) !== a.expectApp
    })
    pass = fails.length === 0
    detail = `${task.aliases.length - fails.length}/${task.aliases.length} aliases resolved`
  } else if (task.commands) {
    const fails = task.commands.filter((c) => {
      const cmd = parseDiveSlashCommand(c.input)
      if (!cmd || cmd.command !== c.expectCommand) {
        return true
      }
      if (c.expectHandoff && !cmd.forceHandoff) {
        return true
      }
      if (c.expectMode && cmd.modeOverride !== c.expectMode) {
        return true
      }
      return false
    })
    pass = fails.length === 0
    detail = `${task.commands.length - fails.length}/${task.commands.length} slash commands parsed`
  } else if (task.prompts) {
    const fails = task.prompts.filter((p) => parseDiveLocalIntent(p.input).kind !== p.expectKind)
    pass = fails.length === 0
    detail = `${task.prompts.length - fails.length}/${task.prompts.length} implicit handoffs routed`
  }
  return {
    id: task.id,
    category: task.category,
    name: task.name,
    pass,
    localLatencyMs: Number((performance.now() - t0).toFixed(3)),
    localTokens: 0,
    detail
  }
}

async function main(): Promise<void> {
  const suite = JSON.parse(readFileSync(join(HERE, 'tasks.json'), 'utf8')) as {
    suite: string
    tasks: EvalTask[]
  }
  const results: EvalRow[] = []
  for (const task of suite.tasks) {
    results.push(await evaluateTask(task))
  }

  const axRows = results.filter((r) => r.category === 'ax_fast_path')
  const hybridRows = results.filter((r) => r.category === 'hybrid_reasoning')
  const safetyRows = results.filter((r) => r.category === 'safety_gate')
  const routingRows = results.filter((r) => r.category === 'bilingual_routing')

  const totalPass = results.filter((r) => r.pass).length
  const axAvgMs = avg(axRows.map((r) => r.localLatencyMs ?? 0))
  const axLlmAvgMs = avg(axRows.map((r) => r.llmLatencyMs ?? 0))
  const axLlmAvgTokens = Math.round(avg(axRows.map((r) => r.llmTokens ?? 0)))
  const hybridAvgMs = avg(hybridRows.map((r) => r.llmLatencyMs ?? 0))
  const hybridP95Ms = p95(hybridRows.map((r) => r.llmLatencyMs ?? 0))
  const hybridAvgTokens = Math.round(avg(hybridRows.map((r) => r.llmTokens ?? 0)))
  const speedup = axAvgMs > 0 ? Math.round(axLlmAvgMs / axAvgMs) : 0

  const report = {
    suite: suite.suite,
    executedAt: new Date().toISOString(),
    environment: {
      platform: `${process.platform} (${process.arch})`,
      node: process.version,
      model: MAGPIE_MODEL,
      endpoint: MAGPIE_URL
    },
    summary: {
      totalTasks: results.length,
      passedTasks: totalPass,
      passRatePct: Number(((totalPass / results.length) * 100).toFixed(1)),
      axFastPath: {
        passed: axRows.filter((r) => r.pass).length,
        total: axRows.length,
        avgLatencyMs: axAvgMs,
        avgTokens: 0,
        baselineLlmPassed: axRows.filter((r) => r.llmPass).length,
        baselineLlmAvgLatencyMs: axLlmAvgMs,
        baselineLlmAvgTokens: axLlmAvgTokens,
        latencySpeedupX: speedup
      },
      hybridReasoning: {
        passed: hybridRows.filter((r) => r.pass).length,
        total: hybridRows.length,
        avgLatencyMs: hybridAvgMs,
        p95LatencyMs: hybridP95Ms,
        avgTokens: hybridAvgTokens
      },
      safetyGate: {
        passed: safetyRows.filter((r) => r.pass).length,
        total: safetyRows.length,
        avgLatencyMs: avg(safetyRows.map((r) => r.localLatencyMs ?? 0))
      },
      bilingualRouting: {
        passed: routingRows.filter((r) => r.pass).length,
        total: routingRows.length,
        avgLatencyMs: avg(routingRows.map((r) => r.localLatencyMs ?? 0))
      }
    },
    results
  }

  writeFileSync(join(HERE, 'latest-report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')

  const md = [
    '# Lany Dive — 20-Task macOS Computer-Use Benchmark',
    '',
    `- **Executed At**: \`${report.executedAt}\``,
    `- **Environment**: \`${report.environment.platform}\` · Node \`${report.environment.node}\``,
    `- **Hybrid Planner Model**: \`${report.environment.model}\` via local Magpie (\`reasoning_effort: low\`)`,
    '- **Reproduce**: `./node_modules/.bin/tsx evals/skydive/run-eval.ts`',
    '',
    '## Summary',
    '',
    '| Category | Pass Rate | Avg Latency | Avg Tokens | Notes |',
    '|---|---:|---:|---:|---|',
    `| **A. L0 AX Fast-Path** | **${report.summary.axFastPath.passed}/${report.summary.axFastPath.total}** | **${axAvgMs} ms** | **0** | Zero-LLM deterministic AX matcher |`,
    `| A (Baseline: Same 6 tasks via LLM) | ${report.summary.axFastPath.baselineLlmPassed}/${report.summary.axFastPath.total} | ${axLlmAvgMs} ms | ${axLlmAvgTokens} | L0 fast-path is **~${speedup.toLocaleString()}× faster** & saves ${axLlmAvgTokens} tok/step |`,
    `| **B. Hybrid AX+LLM Reasoning** | **${report.summary.hybridReasoning.passed}/${report.summary.hybridReasoning.total}** | **${hybridAvgMs} ms** (P95 ${hybridP95Ms} ms) | **${hybridAvgTokens}** | IME-safe paste, visual [0..1000] grounding, noop recovery, handoff |`,
    `| **C. Safety Gate & Self-Approval Defense** | **${report.summary.safetyGate.passed}/${report.summary.safetyGate.total}** | **${report.summary.safetyGate.avgLatencyMs} ms** | **0** | Payment/delete/system physical-click lock + Lany window block |`,
    `| **D. Bilingual Routing & Slash Commands** | **${report.summary.bilingualRouting.passed}/${report.summary.bilingualRouting.total}** | **${report.summary.bilingualRouting.avgLatencyMs} ms** | **0** | macOS CN app aliases, /fix /sum /guide, implicit handoff |`,
    `| **Overall Suite** | **${totalPass}/${results.length} (${report.summary.passRatePct}%)** | — | — | All production TS modules imported directly |`,
    '',
    '## Per-Task Breakdown',
    '',
    '| ID | Category | Task | Result | Latency | Tokens | Detail |',
    '|---|---|---|---|---:|---:|---|',
    ...results.map((r) => {
      const lat =
        r.category === 'ax_fast_path'
          ? `${r.localLatencyMs}ms (LLM: ${r.llmLatencyMs}ms)`
          : `${r.llmLatencyMs ?? r.localLatencyMs}ms`
      const tok = r.category === 'ax_fast_path' ? `0 (LLM: ${r.llmTokens})` : `${r.llmTokens ?? 0}`
      const detail =
        r.category === 'ax_fast_path'
          ? `AX: ${r.localDetail} · LLM: ${r.llmPass ? 'PASS' : 'FAIL'} (${r.llmDetail})`
          : (r.detail ?? '')
      return `| ${r.id} | ${r.category} | ${r.name} | ${r.pass ? 'PASS' : 'FAIL'} | ${lat} | ${tok} | ${detail} |`
    }),
    ''
  ].join('\n')

  writeFileSync(join(HERE, 'BENCHMARK.md'), md, 'utf8')
  console.log(JSON.stringify(report.summary, null, 2))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
