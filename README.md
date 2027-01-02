<div align="center">
  <br />
  <img src="resources/build/icon.png" alt="Lany Agent" width="88" height="88" />
  <br />
  <h1>Lany Agent</h1>
  <p>
    <strong>把所有 AI 智能体装进同一个统一入口 · 桌面端 + 手机端联动的多 Agent 协作工作台</strong><br />
    <sub>无论你用 Claude、Codex、Antigravity（反重力）、DeepSeek、WorkBuddy、Qoder 还是本地 Ollama，一个软件统统接进来一起干活</sub>
  </p>
  <p>
    <a href="https://github.com/LanyXiaosheng/lany-agent-desktop/releases/latest">
      <img src="https://img.shields.io/github/v/release/LanyXiaosheng/lany-agent-desktop?style=flat-square&color=2563eb&label=Latest" alt="Latest Release" />
    </a>
    <img src="https://img.shields.io/badge/Platforms-macOS%20%7C%20Windows%20%7C%20Android%20%7C%20iOS-111113?style=flat-square" alt="Platforms" />
    <img src="https://img.shields.io/badge/Local--First-BYO%20Keys%20%26%20CLIs-27272a?style=flat-square" alt="Local-First" />
    <img src="https://img.shields.io/badge/License-MIT-3f3f46?style=flat-square" alt="License: MIT" />
  </p>
  <p>
    <a href="#一句话看懂它能干嘛">它能干嘛</a> &nbsp;·&nbsp;
    <a href="#5-个最常用的真实场景">核心场景</a> &nbsp;·&nbsp;
    <a href="#和常见工具有什么区别">差异对比</a> &nbsp;·&nbsp;
    <a href="#实机效果">实机效果</a> &nbsp;·&nbsp;
    <a href="#3-分钟快速上手">下载上手</a> &nbsp;·&nbsp;
    <a href="#常见问题-faq">FAQ</a>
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

## 一句话看懂它能干嘛

如果你平时同时在用好几个 AI 工具——比如用 **Claude Code** 写架构、**Codex** 改代码、**Antigravity（反重力）** 做全栈、**DeepSeek / WorkBuddy / Qoder / Kimi** 查资料写方案——每天在十几个网页、终端和编辑器窗口里来回切、复制粘贴上下文，**Lany Agent 就是把它们全部收口到一个地方的「AI 团队指挥台」**。

- **像建微信群一样拉 AI 组队**：给每个智能体分配不同模型、人设和长期记忆，拉进一个群里互相 `@` 接力干活（类似多 AI 群聊工具，但它**不只是聊天，还能直接读写你电脑里的文件、跑命令、改代码、调 MCP**）。
- **一个项目同时开多条并行线程**：左边让 Codex 修 Bug，右边让 Claude 写新功能，各自独立分支互不打架。
- **出门在外用手机随时遥控电脑**：手机端直接连回你的电脑，像聊微信一样跟助手对话、审批执行权限、看今日进度、发版或安排定时任务。

```mermaid
flowchart LR
  subgraph Entry["随时随地发指令"]
    PC["桌面端 macOS / Windows"]
    Phone["手机端 Android / iOS"]
    Dive["Lany Dive 灵动岛 · 看屏即问"]
  end

  Hub["Lany Agent 统一指挥台<br/>群聊协作 · 记忆库 · 并行工作区 · 定时任务"]

  subgraph Agents["接入你已有的任意 AI"]
    A1["Claude Code / Codex"]
    A2["Antigravity / Gemini CLI"]
    A3["DeepSeek / WorkBuddy / Qoder"]
    A4["Kimi / OpenCode / 本地 Ollama"]
  end

  subgraph Tools["真正落地的本机能力"]
    T1["代码仓库 & Git 分支隔离"]
    T2["终端命令 & MCP 工具链"]
    T3["长期记忆 SOUL / MEMORY"]
  end

  PC --> Hub
  Phone --> Hub
  Dive --> Hub
  Hub --> A1 & A2 & A3 & A4
  Hub --> T1 & T2 & T3
```

---

## 5 个最常用的真实场景

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>1. 多 AI 群聊协作（不止聊天，真能干活）</h3>
      <p>把不同模型的智能体（如「产品」「架构」「审稿人」「运营」）拉进同一个群，各自拥有独立人设（<code>SOUL.md</code>）和长期记忆（<code>MEMORY.md</code>）。在群里直接 <code>@产品</code> 出方案、<code>@架构</code> 落代码，支持分组折叠管理。</p>
    </td>
    <td width="50%" valign="top">
      <h3>2. 统一入口，不再在十几个窗口里切来切去</h3>
      <p>无论是 Claude Code、Codex、Antigravity、DeepSeek、WorkBuddy、Qoder、Gemini CLI 还是本地 Ollama / Magpie，全部收进同一套清爽界面。对话框内直接敲 <code>/</code> 选命令与 <strong>MCP 工具</strong>，敲 <code>@</code> 引用文件或成员。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>3. 多分支并行开发，互不覆盖代码</h3>
      <p>每个编码会话自动绑定独立的 Git Worktree 工作区：同一仓库可同时让多个智能体在不同分支并行干活；右侧自带文件树、代码 Diff 审查、终端和内置浏览器，改完直接检视提交。</p>
    </td>
    <td width="50%" valign="top">
      <h3>4. 手机端远程接管，下班路上也能推进度</h3>
      <p>Android / iOS 移动端支持局域网直连或自建隧道外网连接：首页像聊天软件一样 1v1 找「个人助手」，左滑查看「今日」待处理事项和「例行任务」，点左上角切换所有智能体、工作区和电脑状态。</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h3>5. Lany Dive 桌面灵动岛 &amp; 例行定时任务</h3>
      <p>桌面端支持快捷键呼出全局浮窗 <strong>Lany Dive</strong>，提供「<strong>看屏问 · 精准指 · 帮我做</strong>」三种模式，直接看懂当前屏幕并协助操作（支持自动发现 Magpie 与本地 Ollama 模型）；配合<strong>例行任务</strong>，让智能体每天定时巡检、整理信息并在对话里第一时间向你汇报。</p>
    </td>
  </tr>
</table>

### 支持接入的 AI 与工具生态

<p>
  <kbd>Claude Code</kbd>&nbsp;
  <kbd>Codex</kbd>&nbsp;
  <kbd>Antigravity (反重力)</kbd>&nbsp;
  <kbd>DeepSeek</kbd>&nbsp;
  <kbd>WorkBuddy</kbd>&nbsp;
  <kbd>Qoder</kbd>&nbsp;
  <kbd>Gemini CLI</kbd>&nbsp;
  <kbd>Kimi CLI</kbd>&nbsp;
  <kbd>Qwen Code</kbd>&nbsp;
  <kbd>OpenCode</kbd>&nbsp;
  <kbd>Cursor CLI</kbd>&nbsp;
  <kbd>GitHub Copilot</kbd>&nbsp;
  <kbd>Ollama / Magpie</kbd>&nbsp;
  <kbd>飞书 / Telegram / Slack / MCP</kbd>
</p>

---

## 和常见工具有什么区别？

| 维度                              | 普通网页 AI（ChatGPT / Claude） | 单一 IDE 编程插件 | 纯多 AI 群聊工具（如 ClawChat 等） |                   **Lany Agent**                    |
| --------------------------------- | :-----------------------------: | :---------------: | :--------------------------------: | :-------------------------------------------------: |
| **多模型 / 多 CLI 统一入口**      |           仅单一厂商            |  绑定单一编辑器   |           支持多模型对话           |             **全部统一接入，随时切换**              |
| **多角色群聊 + 独立长期记忆**     |               ❌                |        ❌         |         ✅ 偏向纯文字群聊          |  **✅ 群聊 + `SOUL.md` / `MEMORY.md` 持久化记忆**   |
| **真能操作本机代码 / 终端 / MCP** |               ❌                |   ✅ 仅限单窗口   |      ❌ 难以深度操作本机工程       |  **✅ Git Worktree 并行隔离 + 终端 + Diff + MCP**   |
| **桌面看屏问答 & 定时自动汇报**   |               ❌                |        ❌         |              部分支持              |       **✅ Lany Dive 灵动岛 + 例行定时任务**        |
| **手机端随时远程操控电脑干活**    |          仅看云端聊天           |        ❌         |             仅云端聊天             | **✅ 手机端直连本机，审批、对话、看工作区一站搞定** |

> 一句话总结：**它 = 多 AI 协作群聊 + 并行 AI 编程工作台 + 你的手机远程 AI 指挥中心。**

---

## 实机效果

> 以下截图均来自实机版本，自动跟随 GitHub 浅色（Porcelain）与深色（Obsidian）主题切换。

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-model-deck-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-model-deck-light.png" />
        <img src="docs/assets/lany-model-deck-light.png" alt="统一模型与推理等级切换面板" width="100%" />
      </picture>
      <p align="center">
        <strong>多模型统一面板 &amp; 推理强度调节</strong><br />
        <sub>顶部一键切换不同厂商 Agent · 快速调节思考深度与权限模式</sub>
      </p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-bot-workspace-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-bot-workspace-light.png" />
        <img src="docs/assets/lany-bot-workspace-light.png" alt="常驻智能体、群组协作与记忆库" width="100%" />
      </picture>
      <p align="center">
        <strong>常驻智能体、协作群组与长期记忆</strong><br />
        <sub>分组管理多个角色 Bot · 独立 <code>SOUL.md</code> / <code>MEMORY.md</code> 与支线对话</sub>
      </p>
    </td>
  </tr>
</table>

<br />

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-settings-modal-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-settings-modal-light.png" />
    <img src="docs/assets/lany-settings-modal-light.png" alt="统一设置中心" width="92%" />
  </picture>
  <p>
    <strong>一站式设置中心（<code>⌘,</code>）</strong><br />
    <sub>集中管理 AI 账户、技能与 MCP、自动化、远程主机与手机配对</sub>
  </p>
</div>

---

## 3 分钟快速上手

### 第一步：下载安装

前往 **[GitHub Releases 最新版本](https://github.com/LanyXiaosheng/lany-agent-desktop/releases/latest)** 下载对应平台安装包：

| 平台                       | 文件名                         | 说明                                     |
| -------------------------- | ------------------------------ | ---------------------------------------- |
| **macOS（Apple Silicon）** | `lany-agent-macos-arm64.dmg`   | 拖入「应用程序」，首次打开见下方解锁命令 |
| **Windows（x64）**         | `lany-agent-windows-setup.exe` | 双击安装即可使用                         |
| **Android 手机端**         | `lany-agent-android.apk`       | 直接安装，应用内支持自动检查并更新       |

<details>
<summary><strong>macOS 首次打开提示「已损坏，无法打开」怎么办？点击展开 10 秒解决</strong></summary>

<br />

因为个人开源构建暂未经过 Apple 公证，macOS Gatekeeper 会拦截首次启动。拖入「应用程序」后，打开「终端」执行下面一条命令即可正常打开：

```bash
xattr -dr com.apple.quarantine "/Applications/Lany Agent.app"
open "/Applications/Lany Agent.app"
```

如果清完隔离属性后仍提示「已损坏」，补执行一次本地临时签名：

```bash
codesign --force --deep --sign - "/Applications/Lany Agent.app"
xattr -dr com.apple.quarantine "/Applications/Lany Agent.app"
open "/Applications/Lany Agent.app"
```

</details>

### 第二步：接入你手头已有的 AI

打开 Lany Agent → 进入 `设置（⌘,）`：

- **用命令行 Agent**：电脑上原本装好的 `Claude Code`、`Codex`、`Gemini CLI`、`Antigravity` 等会自动被识别，不用重复折腾。
- **用 API / 本地模型**：在 `AI 提供商账户` 中配置 DeepSeek、Magpie、Ollama 等即可；在 `技能与 MCP` 里可以勾选给哪些智能体和项目开放 MCP 服务。

### 第三步：开始协作（推荐 3 个动作）

1. **建一个「个人助手」**：在左侧 `智能体` 点 `+`，选模板或自由设定职责，以后查资料、整理笔记、管电脑都直接找它。
2. **拉一个「多 AI 群组」**：新建群组，把不同模型的智能体拉进同一个房间，在群里 `@` 它们接力完成复杂任务。
3. **手机扫码联动**：打开电脑端 `设置 → 移动端`，用 Android 版 Lany Agent 扫码配对，随时在手机上接着聊、批权限、看进度。

---

## 常见问题 FAQ

**Q1：这个软件要收费吗？怎么计费？**
完全免费开源。Lany Agent 只是一个运行在你自己设备上的客户端与调度台，直接复用你已有的 Claude / Codex / DeepSeek / WorkBuddy / Ollama 等账号或本地模型，不抽成也不中转你的 API Key。

**Q2：我不写代码，只是日常办公 / 做自媒体 / 做研究能用吗？**
完全可以。你可以只用「智能体 + 群聊 + 记忆库 + 例行定时任务 + 手机端」这一套：把资料、SOP、风格偏好写进智能体的记忆里，配合定时任务每天自动搜集整理并推送到你手机上。

**Q3：我的聊天记录、代码和 Key 会上传到什么服务器吗？**
不会。Lany Agent 是 **Local-First（本地优先）** 架构，所有会话、记忆文件、代码仓库和配置都保存在你自己的电脑本地；手机端默认走局域网直连，也可以用你自己的域名搭 Cloudflare Tunnel 加密直连。

**Q4：移动端支持主题切换吗？**
支持。在手机端 `设置 → 外观` 中支持浅色/深色跟随系统，并可在 **液态毛玻璃（默认）**、**瓷白微晶 Porcelain**、**黑曜棱镜 Obsidian** 三种界面风格间即时切换。

---

## 进阶配置与源码构建

<details>
<summary><strong>通过 Cloudflare Tunnel 让手机在外网直连家里电脑（可选）</strong></summary>

<br />

手机默认通过局域网直连桌面端。若想在外网也能连，可以用 Cloudflare Tunnel 把本机运行时的 WebSocket 端口暴露成一个 HTTPS 域名（下面用 `lany.example.com` 占位，请换成你自己的域名）。

**前置条件**：已安装 `cloudflared`、拥有托管在 Cloudflare 的域名，并且桌面端是以安装版 `/Applications/Lany Agent.app` 运行。

1. **确认安装版监听的端口**（默认 `6768`，如被占用会回退到 `6770` 并持久化）：

   ```bash
   lsof -nP -iTCP -sTCP:LISTEN | grep -i "Lany Agent"
   cat "$HOME/Library/Application Support/lany/mobile-ws-fallback-port.json" 2>/dev/null
   ```

2. **创建隧道并绑定域名**（只需一次）：

   ```bash
   cloudflared tunnel login
   cloudflared tunnel create lany-agent
   cloudflared tunnel route dns lany-agent lany.example.com
   ```

3. **配置隧道入口指向本机端口**（在 Cloudflare Zero Trust 控制台 Public Hostname 指向 `http://127.0.0.1:<端口>`）：

   ```yaml
   ingress:
     - hostname: lany.example.com
       service: http://127.0.0.1:6770
     - service: http_status:404
   ```

4. **常驻运行 `cloudflared`** 并验证公网可达（返回 `200` 且哈希与本地一致）：

   ```bash
   curl -sS -o /dev/null -w "%{http_code}\n" https://lany.example.com/
   ```

5. **生成走隧道的手机配对码**：

   ```bash
   lany pair --mobile --address https://lany.example.com
   ```

   用 Lany Agent 手机端扫码即可；也可在桌面端 `设置 → 移动端` 的「自定义地址」填入同一个 `https://` 地址。不再需要某台设备时可用 `lany pair devices` 和 `lany pair revoke <deviceId>` 随时撤销。

</details>

<details>
<summary><strong>开发者：从源码本地运行与打包</strong></summary>

<br />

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

更多工程文档见 [docs/development.md](docs/development.md) 与 [mobile/README.md](mobile/README.md)。

</details>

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
