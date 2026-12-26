<div align="center">
  <br />
  <img src="resources/build/icon.png" alt="Lany Agent" width="84" height="84" />
  <br />
  <h1>Lany Agent</h1>
  <p>
    <strong>面向多智能体并行开发与常驻 Bot 协同的极简工作台</strong><br />
    <sub>Agent-First Workspace · Porcelain &amp; Obsidian Prism · macOS · Windows · Android · iOS</sub>
  </p>
  <p>
    <a href="https://github.com/LanyXiaosheng/lany-agent-desktop/releases/latest">
      <img src="https://img.shields.io/badge/Release-v1.0.8-2563eb?style=flat-square" alt="Release v1.0.8" />
    </a>
    <img src="https://img.shields.io/badge/Platforms-macOS%20%7C%20Windows%20%7C%20Android-111113?style=flat-square" alt="Platforms" />
    <img src="https://img.shields.io/badge/Stack-Electron%2045%20%C2%B7%20React%2019%20%C2%B7%20Expo-27272a?style=flat-square" alt="Stack" />
    <img src="https://img.shields.io/badge/License-MIT-3f3f46?style=flat-square" alt="License: MIT" />
  </p>
  <p>
    <a href="#实机效果">实机效果</a> &nbsp;·&nbsp;
    <a href="#核心能力">核心能力</a> &nbsp;·&nbsp;
    <a href="#下载与快速开始">下载与构建</a> &nbsp;·&nbsp;
    <a href="#code-signing-policy">签名与声明</a>
  </p>
  <br />
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-preview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-preview-light.png" />
    <img src="docs/assets/lany-preview-light.png" alt="Lany Agent 实机界面（自动适配深浅色模式）" width="100%" />
  </picture>
  <br />
</div>

---

## 实机效果

> 所有界面均截取自当前实机版本，自动跟随 GitHub 浅色（Porcelain）与深色（Obsidian）主题切换。

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-model-deck-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-model-deck-light.png" />
        <img src="docs/assets/lany-model-deck-light.png" alt="模型面板与星空推理滑块" width="100%" />
      </picture>
      <p align="center">
        <strong>悬浮模型面板 &amp; 流光星空推理滑块</strong><br />
        <sub>顶部横向多厂商 Agent Dock · 实时流光星尘推理等级滑轨 · Ultracode 一键切换</sub>
      </p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-bot-workspace-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-bot-workspace-light.png" />
        <img src="docs/assets/lany-bot-workspace-light.png" alt="常驻 Bot 对话舞台与记忆文件树" width="100%" />
      </picture>
      <p align="center">
        <strong>常驻 Bots、动态像素精灵与独立记忆</strong><br />
        <sub>2×2 群组拼贴与微动效像素机器人 · 独立 <code>SOUL.md</code> / <code>MEMORY.md</code> 与支线会话</sub>
      </p>
    </td>
  </tr>
</table>

<br />

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-settings-modal-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-settings-modal-light.png" />
    <img src="docs/assets/lany-settings-modal-light.png" alt="居中悬浮磨砂设置窗口" width="92%" />
  </picture>
  <p>
    <strong>居中悬浮设置窗口（<code>⌘,</code>）</strong><br />
    <sub>背景工作区实时保活不跳切 · 统一治理智能体、MCP、自动化、远程主机与移动端配对</sub>
  </p>
</div>

---

## 核心能力

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>并行 Worktree 与多智能体编排</h3>
      <p>每个任务独占隔离的 Git Worktree 与独立会话上下文，同屏并行推进多个分支与研究任务；顶部悬浮活动中心实时聚合待审批、运行中与未读动态。</p>
    </td>
    <td width="50%" valign="top">
      <h3>常驻 Bots 与多渠道协同</h3>
      <p>支持自定义人设（<code>SOUL.md</code>）、持久化记忆（<code>MEMORY.md</code>）、定时巡检与群组协作，无缝接入飞书、GitHub、Telegram、Slack、Discord 与自定义 MCP。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>对话舞台与统一检查器</h3>
      <p>结构化工具流、内联 Diff 批注与 WebGL 终端无缝切换；右侧集成<strong>文件树（含包路径自动折叠）· 会话历史 · 源代码变更 · PR 检查</strong>四合一面板。</p>
    </td>
    <td width="50%" valign="top">
      <h3>全平台与移动端 Companion</h3>
      <p>覆盖 macOS、Windows 与 Android / iOS 移动端（与 PC 端保持一致的动态像素机器人头像与品牌图标），支持局域网与端到端加密中继随时审批与接管会话。</p>
    </td>
  </tr>
</table>

### 兼容任意 CLI / ACP 智能体

<p>
  <kbd>Claude Code</kbd>&nbsp;
  <kbd>Codex</kbd>&nbsp;
  <kbd>Gemini CLI</kbd>&nbsp;
  <kbd>OpenCode</kbd>&nbsp;
  <kbd>Antigravity</kbd>&nbsp;
  <kbd>Cursor CLI</kbd>&nbsp;
  <kbd>DeepSeek</kbd>&nbsp;
  <kbd>Qwen Code</kbd>&nbsp;
  <kbd>Kimi CLI</kbd>&nbsp;
  <kbd>GitHub Copilot</kbd>&nbsp;
  <kbd>Hermes Agent</kbd>&nbsp;
  <kbd>Cline</kbd>&nbsp;
  <kbd>Pi</kbd>&nbsp;
  <kbd>+ 任意终端 Agent</kbd>
</p>

---

## 下载与快速开始

### 直接安装（GitHub Releases）

前往 **[Releases 页面](https://github.com/LanyXiaosheng/lany-agent-desktop/releases/latest)** 获取对应平台安装包：

| 平台                    | 安装包                                                       |
| ----------------------- | ------------------------------------------------------------ |
| **macOS Apple Silicon** | `lany-agent-macos-arm64.dmg`                                 |
| **Windows x64**         | `lany-agent-windows-setup.exe`                               |
| **Android**             | `lany-agent-android.apk`（直接侧载安装，应用内自动检查更新） |

### 本地源码运行

> 环境要求：Node.js `24+` · `pnpm@12.18.0`

```bash
git clone https://github.com/LanyXiaosheng/lany-agent-desktop.git
cd lany-agent-desktop
pnpm install
pnpm dev
```

常用构建命令：

```bash
pnpm run build:mac         # 打包 macOS .dmg
pnpm run build:win         # 打包 Windows 安装包
pnpm run build:mobile-web  # 构建移动端内嵌 Web Bundle
```

更多工程规范见 [docs/development.md](docs/development.md) 与 [mobile/README.md](mobile/README.md)。

---

## Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Author / Committer:** [LanyXiaosheng](https://github.com/LanyXiaosheng)
- **Reviewer:** [LanyXiaosheng](https://github.com/LanyXiaosheng)
- **Approver:** [LanyXiaosheng](https://github.com/LanyXiaosheng)

Each Windows release signing request is manually reviewed and approved by the approver above.

**Privacy statement:** This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. Lany Agent only connects to third-party services (such as AI providers, GitHub, and update endpoints) that the user configures or requests; optional telemetry is sent only after the user explicitly opts in.

---

## 声明与开源许可

- 本项目为 **LanyXiaosheng 个人学习与技术研究项目**，仅限个人学习与本地实验，**不涉及任何商业用途**。
- 基于上游开源项目 **[stablyai/orca](https://github.com/stablyai/orca)**（MIT License）二次开发，原项目版权归原作者所有；如有任何问题请联系 `lanyxiaosheng@gmail.com`。
