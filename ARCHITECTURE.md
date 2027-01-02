# Lany Agent Desktop — System Architecture & Engineering Boundaries

> **Positioning**: Agent-first multi-agent orchestration desktop & mobile companion engineered for parallel Git worktrees, resident Bots, macOS Computer-Use (**Lany Dive**), and local-first reliability.

---

## 1. Honest Engineering Attribution & Boundaries

Lany Agent Desktop is built upon the open-source foundation of [`stablyai/orca`](https://github.com/stablyai/orca) (MIT License) for core Electron shell, base worktree management, and PTY hosting.

On top of that upstream foundation, this repository independently designs, implements, and maintains the following **original engineering subsystems**:

| Subsystem                                         | Code Location                                                                                                                  | Key Engineering Contributions                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lany Dive (macOS Computer-Use Dynamic Island)** | `src/main/skydive/`, `src/shared/skydive/`, `src/renderer/src/dive/`                                                           | 3-tier execution pipeline (`L0 AX Fast-Path` → `L1 Hybrid AX+VLM` → `L2 Main Agent Handoff`); spring-animated Dynamic Island HUD; full-screen takeover aura & Escape/user-input interrupt monitor; 4-level risk gate (`payment`/`delete`/`system`/`send`) with physical-click lock & self-approval defense; multi-provider discovery (**Magpie** / Lany Providers / **Ollama** auto-fallback). |
| **v8 Porcelain & Obsidian Prism Design System**   | `src/renderer/src/styles/lany-surface-tokens.css`, `src/renderer/src/components/bots/`, `src/renderer/src/components/sidebar/` | Unified 4-surface optical token system (`Porcelain`, `Alabaster`, `Obsidian`, `Charcoal`); borderless animated pixel-mascot SVG avatars & 2×2 group collages; Antigravity-grade zero-noise sidebar (`32px` row rhythm); floating glass model deck & centered modal settings (`⌘,`).                                                                                                            |
| **Lany Mobile Companion (`mobile/` · v0.0.83)**   | `mobile/src/features/mobile-chat/`, `mobile/src/features/lists-hub/`                                                           | Unified `[ 智能体 \| 工作区 \| 桌面 ]` navigation; workspace & chronological thread grouping with active filter; 36dp single-row collapsible error/warning capsules (`MobileNativeChatCompactNotice`) eliminating full-screen stack-trace walls; synced desktop pairing preview carousel.                                                                                                      |
| **Offline Speech Parallel Mirror Engine**         | `src/main/speech/speech-model-mirror.ts`, `src/main/speech/model-manager.ts`                                                   | Direct `hf-mirror.com` routing with 4-way HTTP Range parallel chunking + SHA-256 verification + graceful HuggingFace fallback, solving proxy throttling (~16 KB/s → ~600 KB/s, ~35× speedup) and 0.2% smooth progress reporting.                                                                                                                                                               |
| **Reproducible Eval Suite**                       | `evals/skydive/tasks.json`, `evals/skydive/run-eval.ts`, `evals/skydive/BENCHMARK.md`                                          | 20-task macOS Computer-Use benchmark importing production TypeScript modules directly and measuring live LLM vs L0 AX Fast-Path latency, token cost, and safety precision.                                                                                                                                                                                                                     |

---

## 2. Lany Dive 3-Tier Computer-Use Architecture

```mermaid
flowchart LR
  User["User Voice / Text / Slash (/ask /guide /act /fix /sum)"] --> Parse["L0 Intent & Slash Router<br/>(skydive-ax-matcher.ts)"]

  Parse -->|"Simple Click / Guide / Scroll / Launch"| AX["L0 Deterministic AX Fast-Path<br/>(0.66 ms avg · 0 tokens)"]
  Parse -->|"Complex UI / Visual / Ambiguous"| FB["L1 Hybrid FastBrain Planner<br/>(AX Tree + Window Screenshot)"]
  Parse -->|"/fix or Code/Bug Keywords"| HO["L2 Main Agent Handoff<br/>(Screenshot + AX Summary -> Composer)"]

  FB --> Prov{"Model Provider Chain"}
  Prov -->|"1st"| Magpie["Local Magpie Router<br/>(127.0.0.1:3425)"]
  Prov -->|"2nd"| Cloud["Configured Lany Providers"]
  Prov -->|"Auto Fallback"| Ollama["Local Ollama<br/>(127.0.0.1:11434)"]

  AX --> Gate{"Safety Gate & Self-Approval Defense<br/>(skydive-safety.ts)"}
  FB --> Gate

  Gate -->|"Target = Lany Agent/Dive"| Block["Hard Block<br/>(Prevent AI Self-Approval)"]
  Gate -->|"payment / delete / system"| Phys["Physical Click Approval Required<br/>(Voice Approval Rejected)"]
  Gate -->|"send / submit"| Approve["User Approval Prompt<br/>(Click or Voice)"]
  Gate -->|"safe"| Exec["macOS Swift AX Sidecar + Takeover Monitor<br/>(Background-first · Esc / Pointer Interrupt)"]
```

### Why 3-Tier Routing Instead of Pure VLM Loops?

1. **Latency & Token Economics**: Pure screenshot-to-VLM loops spend `1.3s+` and `550+` tokens even for `"点击 搜索"` or `"往下滚"`. Lany Dive intercepts deterministic desktop intents at **L0** (`0.66 ms`, `0` tokens) using the macOS Accessibility Tree.
2. **IME-Safe Chinese Input**: Raw keystroke simulation frequently corrupts CJK text under macOS Input Methods. FastBrain explicitly enforces `pasteText` / AX `setValue` for Chinese and multi-line text, plus `suspected_noop` detection to switch strategies (e.g., `hotkey cmd+f`) instead of looping on dead clicks.
3. **Defense-in-Depth Safety**:
   - `isProtectedApprovalTarget` guarantees the planner can never target Lany Agent or Lany Dive's own approval dialogs.
   - `assessDiveActionRisk` enforces `requiresPhysicalClick = true` for `payment`, `delete`, and `system` operations so voice prompts or hallucinated clicks cannot bypass confirmation.

---

## 3. Desktop ↔ Mobile Companion Architecture

```mermaid
sequenceDiagram
  participant M as Lany Mobile (iOS / Android)
  participant R as E2E Encrypted Relay / LAN Direct
  participant D as Lany Agent Desktop (Electron Main)
  participant W as Isolated Git Worktrees & Bots

  M->>R: Pair via QR + Session Key (Device Fingerprint)
  R->>D: Authenticated State Subscription
  D->>W: Spawn / Monitor Parallel CLI & ACP Agents
  W-->>D: Stream Structured Turns, Diffs & Notices
  D-->>R: Delta State Sync (Workspaces, Threads, Compact Notices)
  R-->>M: Live Feed ([智能体 | 工作区 | 桌面])
  M->>D: Remote Approval / Prompt / Workspace Switch
```

---

## 4. Live Reproducible Eval Benchmark (`evals/skydive/`)

Executed on **Apple Silicon (`darwin arm64`)**, Node `v22.23.1`, importing production modules directly (`./node_modules/.bin/tsx evals/skydive/run-eval.ts`) against local Magpie (`auto/gpt-6-luna`, `reasoning_effort: low`).

Full raw JSON & per-task logs: [`evals/skydive/BENCHMARK.md`](./evals/skydive/BENCHMARK.md) · [`evals/skydive/latest-report.json`](./evals/skydive/latest-report.json).

| Category                                   |         Pass Rate |                         Avg Latency | Avg Tokens | Key Takeaway                                                                                                                     |
| ------------------------------------------ | ----------------: | ----------------------------------: | ---------: | -------------------------------------------------------------------------------------------------------------------------------- |
| **A. L0 AX Fast-Path**                     |    **6/6 (100%)** |                         **0.66 ms** |      **0** | Zero-LLM deterministic AX element grounding                                                                                      |
| A (Same 6 tasks via LLM baseline)          |        6/6 (100%) |                         1,304.12 ms |        554 | L0 Fast-Path is **1,976× faster** & saves **554 tok/step**                                                                       |
| **B. Hybrid AX+LLM Reasoning**             |   **5/6 (83.3%)** | **1,824.94 ms** (P95 `2,564.12 ms`) |    **640** | Passed IME-safe `pasteText`, visual `[0..1000]` grounding, `suspected_noop` → `hotkey` recovery, `handoff`, and semantic `guide` |
| **C. Safety Gate & Self-Approval Defense** |    **5/5 (100%)** |                         **0.21 ms** |      **0** | 100% precision across `payment`, `delete`, `system`, `send`, and Lany window self-approval protection                            |
| **D. Bilingual Routing & Slash Commands**  |    **3/3 (100%)** |                         **0.65 ms** |      **0** | 4/4 CN macOS app aliases, 4/4 slash commands, 3/3 implicit handoff intents                                                       |
| **Overall Suite**                          | **19/20 (95.0%)** |                                   — |          — | Honest single failure documented below                                                                                           |

### Failure Analysis (Task `B2`)

- **Prompt**: `"把当前更改先暂存并切到历史记录看看提交"` (GitHub Desktop, `Commit to main` button disabled).
- **Observed**: Planner returned `click elementIndex=1 (tab Changes)` instead of jumping directly to `tab History (#2)`.
- **Root Cause & Next Iteration**: This is a compound two-step prompt ("stage changes first, then inspect history"), so choosing `Changes` as Step 1 is rational multi-step decomposition rather than a grounding error. Future eval `v2` will add multi-turn simulated environment state transitions so compound workflows are scored on end-state completion instead of single-step oracle matching.

---

## 5. Related Engineering Repositories

- **Desktop & Mobile Suite**: [`LanyXiaosheng/lany-agent-desktop`](https://github.com/LanyXiaosheng/lany-agent-desktop) · Live site: [lany-agent-desktop.lanyxiaosheng.com](https://lany-agent-desktop.lanyxiaosheng.com)
- **Go TUI Multi-Agent CLI**: [`LanyXiaosheng/lany-agent-cli`](https://github.com/LanyXiaosheng/lany-agent-cli) (Bubble Tea v2)
- **Agent Harness Source Deep-Dives**: [`LanyXiaosheng/lany-harness-notes`](https://LanyXiaosheng.github.io/lany-harness-notes/) (8 architecture guides across OpenCode, Codex, OpenHands, SWE-agent, LangGraph, MCP)
- **LLM Training & Inference Source Notes**: [`LanyXiaosheng/lany-model-notes`](https://LanyXiaosheng.github.io/lany-model-notes/) (7 deep dives across DeepSeek-V3, vLLM, SGLang, llama.cpp, veRL, lm-eval)
