<div align="center">
  <br />
  <img src="resources/build/icon.png" alt="Lany Agent" width="84" height="84" />
  <br />
  <h1>Lany Agent</h1>
  <p>
    <strong>面向多智能体并行开发与协同编排的极简桌面工作台</strong><br />
    <sub>Agent-First Multi-Agent Desktop Workspace &nbsp;·&nbsp; macOS · Windows · Linux · iOS · Android</sub>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Release-v1.0.7-2563eb?style=flat-square" alt="Release v1.0.7" />
    <img src="https://img.shields.io/badge/Core-1.4.214-111113?style=flat-square" alt="Core 1.4.214" />
    <img src="https://img.shields.io/badge/Desktop-macOS%20%7C%20Windows%20%7C%20Linux-27272a?style=flat-square" alt="Desktop: macOS | Windows | Linux" />
    <img src="https://img.shields.io/badge/Mobile-iOS%20%7C%20Android-27272a?style=flat-square" alt="Mobile: iOS | Android" />
    <img src="https://img.shields.io/badge/Stack-Electron%2045%20%C2%B7%20React%2019%20%C2%B7%20TS-2563eb?style=flat-square" alt="Tech Stack" />
    <img src="https://img.shields.io/badge/License-MIT-111113?style=flat-square" alt="License: MIT" />
    <img src="https://img.shields.io/badge/Usage-Personal%20Learning-3f3f46?style=flat-square" alt="Personal learning / non-commercial" />
  </p>
  <p>
    <a href="#v8-porcelain--obsidian-prism-设计系统">设计系统</a> &nbsp;·&nbsp;
    <a href="#核心能力">核心能力</a> &nbsp;·&nbsp;
    <a href="#支持的智能体">支持智能体</a> &nbsp;·&nbsp;
    <a href="#多端原生图标与移动端侧载">多端交付</a> &nbsp;·&nbsp;
    <a href="#工程架构">工程架构</a> &nbsp;·&nbsp;
    <a href="#本地开发与构建">快速开始</a> &nbsp;·&nbsp;
    <a href="#code-signing-policy">签名与许可</a>
  </p>
  <br />
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-preview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-preview-light.png" />
    <img src="docs/assets/lany-preview-light.png" alt="Lany Agent 极简多智能体桌面工作台预览（自动适配浅色与深色模式）" width="100%" />
  </picture>
  <br />
</div>

---

## 为什么是 Lany Agent

大多数 AI 编程客户端仍在重型 IDE 骨架上层层叠加侧边轨、状态栏与高对比度边框，让界面噪声盖过了智能体对话与并行交付本身。

**Lany Agent** 基于开源多智能体引擎 [stablyai/orca](https://github.com/stablyai/orca)（基线提交 `cde7e227`）深度重构，以 **Agent-First（智能体优先）** 与 **De-IDE（去编辑器化）** 为核心设计准则——在克制、通透、低噪声的统一画布中，将并行 Git Worktree、常驻 Bots、结构化对话与原生终端、内联代码 Diff 审阅、自动化工作流与移动端协同整合为一体。

---

## v8 Porcelain & Obsidian Prism 设计系统

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-model-deck-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-model-deck-light.png" />
        <img src="docs/assets/lany-model-deck-light.png" alt="Floating Glass Model Deck 与星河推理滑块" width="100%" />
      </picture>
      <p align="center">
        <strong>悬浮毛玻璃模型面板 &amp; 星河推理滑块</strong><br />
        <sub>500px 磨砂浮层 · 顶部横向厂商 Agent Dock · 钴蓝-靛紫星河推理等级滑轨</sub>
      </p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lany-settings-modal-dark.png" />
        <source media="(prefers-color-scheme: light)" srcset="docs/assets/lany-settings-modal-light.png" />
        <img src="docs/assets/lany-settings-modal-light.png" alt="居中悬浮设置模态窗口" width="100%" />
      </picture>
      <p align="center">
        <strong>居中悬浮设置窗口（Settings Modal）</strong><br />
        <sub><code>⌘,</code> 唤出居中磨砂弹窗 · 后台工作区持续挂载不跳切 · <code>ESC</code> / 遮罩即关</sub>
      </p>
    </td>
  </tr>
</table>

| 设计维度                          | 规范细节                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **4 套光学表面 & 全局 Token**     | 内置浅色（Porcelain 瓷白 / Alabaster 柔白）与深色（Obsidian 黑曜石 / Charcoal 暖炭）双套光学基底，由 `lany-surface-tokens.css` 统一治理全局弹窗、菜单、选择器、聚焦环与中性触感按钮。 |
| **无边框动态像素萌宠 & 群组拼贴** | 全面移除旧版方形卡通贴图边框，采用轻量 SVG 像素萌宠精灵（呼吸、眨眼、听歌、工作态节奏联动）与厂商标识并存；多人群组统一 4 宫格 2×2 拼贴，`+N` 角标稳定落在右下 4 号位。               |
| **极简双栏侧边与精准对齐**        | 左侧采用 Antigravity 风格零噪声层级：精简项目筛选菜单（5 项主选项 + 二级高级筛选）、统一 `32px` 行高节律、连续纵向引导细线与智能体滚动区上下柔光渐隐遮罩，杜绝头像硬切。              |
| **Porcelain 对话交付舞台**        | 短回复轻盈气泡 + 长交付全宽瓷白卡片与底部输入框垂直对齐；行内 Bot 创建建议卡采用中性触感按钮；灵魂/记忆变更降噪为静默瓷白印章，搭配 8px 半透明细圆角滚动条与视口上下缘微渐隐。        |
| **右侧常驻 Bot 与记忆工作区**     | 无冗余空闲角标的 Bot Hero 卡片 + 极简下划线检查器标签；记忆子页升级瓷白微圆角分段器、静默浅灰快速记录条与清晰容量进度条，完整保留 Reduced-Motion 与单色无障碍兜底。                   |
| **原生中文与独立隔离**            | 默认开箱即用简体中文与优化中文字体栈（`Geist` / `SF Pro Text` / `PingFang SC`）；独立 Bundle ID（`com.lany.agent` / `com.lany.agent.dev`），与上游应用数据及钥匙串完全隔离。          |

---

## 核心能力

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>并行 Worktree 编排</h3>
      <p>为每个智能体分配相互隔离的 Git Worktree 或本地目录工作区，同时推进多个特性分支、重构与研究任务；在同一窗口横向比对输出、审阅变更并安全合并。</p>
    </td>
    <td width="50%" valign="top">
      <h3>常驻 Bots 与多渠道协同</h3>
      <p>内置拥有独立人设、持久化记忆、专属文件树与定时巡检能力的常驻 Bot 体系；支持 Slack / Linear / GitHub / Discord / Telegram / 飞书连接器与支线会话。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>结构化对话与 WebGL 终端双模式</h3>
      <p>默认以清晰的工具调用流与内联差异卡片呈现对话，同时内置 Ghostty 级 WebGL 无限分屏终端与持久滚动历史；任何 CLI 工具均可无缝接入。</p>
    </td>
    <td width="50%" valign="top">
      <h3>内联 Diff 批注与内嵌浏览器</h3>
      <p>统一 44px 顶栏整合文件、源代码变更与检查器视图，可在任意 Diff 行写批注并直接发回智能体；内嵌 Chromium 浏览器支持拾取 DOM、样式与局部截图。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>任务、自动化与技能生态</h3>
      <p>原生对接 GitHub、GitLab、Linear 与 Jira 议题/PR；提供定时触发的自动化任务（Automations）、内置与本地链接 Skills、MCP 服务器及声明式插件体系。</p>
    </td>
    <td width="50%" valign="top">
      <h3>SSH 远程主机与移动端 Companion</h3>
      <p>通过 SSH 在远程主机运行完整 Worktree、终端与端口转发；配套 iOS / Android 客户端支持端到端加密 Relay 与局域网直连，离座即可审批权限与追踪进度。</p>
    </td>
  </tr>
</table>

---

## 支持的智能体

兼容所有基于终端或 ACP / 结构化协议运行的 AI Coding Agent——只要能在终端运行，就能在 **Lany Agent** 中并行编排：

<p>
  <kbd>Claude Code</kbd>&nbsp;
  <kbd>Codex</kbd>&nbsp;
  <kbd>Gemini CLI</kbd>&nbsp;
  <kbd>OpenCode</kbd>&nbsp;
  <kbd>Antigravity</kbd>&nbsp;
  <kbd>Cursor CLI</kbd>&nbsp;
  <kbd>GitHub Copilot</kbd>&nbsp;
  <kbd>DeepSeek Harness</kbd>&nbsp;
  <kbd>Qwen Code</kbd>&nbsp;
  <kbd>Kimi CLI</kbd>&nbsp;
  <kbd>Amp</kbd>&nbsp;
  <kbd>Cline</kbd>&nbsp;
  <kbd>Goose</kbd>&nbsp;
  <kbd>Hermes Agent</kbd>&nbsp;
  <kbd>Pi</kbd>&nbsp;
  <kbd>Kiro</kbd>&nbsp;
  <kbd>Droid</kbd>&nbsp;
  <kbd>Continue</kbd>&nbsp;
  <kbd>Mistral Vibe</kbd>&nbsp;
  <kbd>+ 任意 CLI 智能体</kbd>
</p>

---

## 多端原生图标与移动端侧载

### 平台专属视觉资产

<table>
  <tr>
    <td align="center" width="33%">
      <br />
      <img src="resources/build/icon.png" alt="macOS & Windows Desktop Icon" width="76" />
      <br /><br />
      <strong>macOS &amp; Windows</strong><br />
      <sub>玻璃方圆底板 · 中心标识 <code>1.26×</code> 放大<br />全套 <code>icon.icns</code> / <code>icon.ico</code> · Windows NSIS 支持自定义安装目录</sub>
      <br /><br />
    </td>
    <td align="center" width="33%">
      <br />
      <img src="mobile/assets/icon.png" alt="iOS Companion Icon" width="76" />
      <br /><br />
      <strong>iOS Companion</strong><br />
      <sub>Expo React Native（iOS 16.4+）<br />原生圆角图标与端到端加密同步</sub>
      <br /><br />
    </td>
    <td align="center" width="33%">
      <br />
      <img src="mobile/assets/adaptive-icon.png" alt="Android Adaptive Icon" width="76" />
      <br /><br />
      <strong>Android Adaptive</strong><br />
      <sub>1024px 透明镂空前景<br />严格匹配 <code>58%</code> Adaptive Icon 安全裁切区</sub>
      <br /><br />
    </td>
  </tr>
</table>

### Android APK 免费侧载（无需上架商店）

移动端（`mobile/`）支持通过 GitHub Actions 免费构建可直接侧载安装的 Release APK（首次构建约 10–15 分钟）：

1. 在 `mobile/app.json` 递增 `expo.version` 与 `expo.android.versionCode` 后推送；
2. 打开仓库 **Actions** → **Mobile Android Sideload APK** → **Run workflow**；
3. 构建完成后在仓库 **Releases** 下载 `android-v<版本>` 的 `app-release.apk`，手机直接下载或通过 `adb install -r app-release.apk` 安装；
4. 应用内「检查更新」自动读取同一 GitHub Release。

> 默认使用 Expo 公共 debug 签名即可自用；如需自定义签名，在仓库 Secrets 中配置 `LANY_ANDROID_KEYSTORE_BASE64`、`LANY_ANDROID_KEYSTORE_PASSWORD`、`LANY_ANDROID_KEY_ALIAS`、`LANY_ANDROID_KEY_PASSWORD`。详见 [mobile/README.md](./mobile/README.md)。

---

## 工程架构

### 技术栈

| 层级             | 核心技术                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------ |
| 桌面容器与构建   | Electron `45` · `electron-vite` · Vite `8` · `electron-builder`                            |
| 渲染层与样式     | React `19`（React Compiler）· TypeScript · Tailwind CSS `4` · Radix UI · Zustand `5`       |
| 终端与内容渲染   | WebGL 终端引擎 · Shiki · React Markdown（GFM / KaTeX）· PDF.js                             |
| 原生加速模块     | Rust / Swift / C++ 原生助手（macOS 菜单栏、进程/句柄监测、CoW Worktree、Windows 原生集成） |
| 移动端与云端中继 | Expo React Native（iOS 16.4+ / Android 12+）· 端到端加密 Relay Edge                        |
| 质量门禁与测试   | Oxlint（含 Type-Aware 与 Design System 规则）· Oxfmt · ast-grep · Vitest · Playwright E2E  |

### 目录结构

```text
lany-agent-desktop/
├── src/
│   ├── main/           # Electron 主进程：会话守护、Worktree、Bots、SSH、Skills 与系统集成
│   ├── preload/        # 隔离预加载桥接层与安全 IPC 契约
│   ├── renderer/       # React 19 桌面界面、Lany v8 Porcelain Prism 主题系统与状态管理
│   ├── cli/            # 命令行接口（工作区创建、快照、自动化与脚本编排）
│   ├── shared/         # 跨进程共享类型、协议与领域模型
│   └── wsl-guest/      # Windows WSL 宿主机协同守护进程
├── mobile/             # Expo React Native 移动端 Companion 应用（iOS / Android）
├── native/             # Rust / Swift / Windows 原生扩展与终端宿主
├── cloud/              # 远程中继与移动端加密同步服务
├── resources/          # 多平台品牌图标、内置插件与 Skills 资源
├── config/             # 构建脚本、静态分析门禁、打包配置与本地化校验工具
├── docs/               # 开发指南、样式规范、架构参考与视觉预览资产
└── tests/              # Playwright E2E 与黄金路径自动化测试
```

---

## 本地开发与构建

### 环境要求

- **Node.js**：`24+`
- **包管理器**：`pnpm@12.18.0`（支持 `corepack enable` 自动启用）
- **平台工具链**：macOS 构建原生辅助组件需安装 Xcode Command Line Tools；部分原生扩展依赖 Rust 工具链

### 安装与启动

```bash
# 1. 克隆仓库
git clone https://github.com/LanyXiaosheng/lany-agent-desktop.git
cd lany-agent-desktop

# 2. 安装依赖（国内网络可附加 ELECTRON_MIRROR 加速 Electron 二进制下载）
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ pnpm install

# 3. 启动热更新开发环境
pnpm dev

# 可选：以干净的全新配置文件启动开发版（不影响本地现有数据）
pnpm dev:fresh
```

### 质量校验与多端打包

| 命令                                                       | 用途                                           |
| ---------------------------------------------------------- | ---------------------------------------------- |
| `pnpm run tc:node` / `pnpm run tc:web` / `pnpm run tc:cli` | 主进程 / 渲染层 / CLI 全量类型检查             |
| `pnpm run format` / `pnpm run lint`                        | Oxfmt 格式化与 Oxlint 静态分析                 |
| `pnpm run check:readme-local-links`                        | 校验 README 全部本地图片与文档链接             |
| `pnpm run build:electron-vite`                             | 仅编译 Main / Preload / Renderer 产物          |
| `pnpm run build:mac`                                       | 打包 macOS `.app` / `.dmg`（含原生辅助组件）   |
| `pnpm run build:win` / `pnpm run build:win:arm64`          | 打包 Windows NSIS 安装包（支持自定义安装路径） |
| `pnpm run build:linux`                                     | 打包 Linux 桌面发行版                          |
| `pnpm run build:mobile-web`                                | 构建移动端内嵌 Web Bundle 并校验完整性         |

---

## 文档索引

- [本地开发与架构指南（Development Guide）](docs/development.md)
- [代码与组件风格规范（Style Guide）](docs/STYLEGUIDE.md)
- [移动端 Companion 工程说明（Mobile README）](mobile/README.md)
- [工程约定与 Agent 协作指南（AGENTS.md）](AGENTS.md)

---

## Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Author / Committer:** [LanyXiaosheng](https://github.com/LanyXiaosheng)
- **Reviewer:** [LanyXiaosheng](https://github.com/LanyXiaosheng)
- **Approver:** [LanyXiaosheng](https://github.com/LanyXiaosheng)

Each Windows release signing request is manually reviewed and approved by the approver above.

**Privacy statement:** This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. Lany Agent only connects to third-party services (such as AI providers, GitHub, and update endpoints) that the user configures or requests; optional telemetry is sent only after the user explicitly opts in.

---

## 用途声明、致谢与开源许可

- 本项目是 **LanyXiaosheng 的个人学习与技术研究项目**，仅用于个人学习与本地实验，**不涉及任何商业用途**；不提供商业服务、技术支持，亦不作任何明示或默示担保。
- 本项目基于上游开源项目 **[stablyai/orca](https://github.com/stablyai/orca)**（基线提交 `cde7e227`，MIT License）进行非官方二次开发，与上游原作者及任何第三方组织无隶属或背书关系；原项目版权归原作者所有。如权利人认为本项目有不妥之处，请联系 lanyxiaosheng@gmail.com，会及时处理。
- 本仓库的个人修改与新增内容版权归 LanyXiaosheng 所有，同样遵循 [MIT License](./LICENSE)。
