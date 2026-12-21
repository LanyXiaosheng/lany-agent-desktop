<h1 align="center">
  <img src="resources/build/icon.png" alt="Lany Agent" width="72" valign="middle" />
  <br />
  Lany Agent
</h1>

<p align="center">
  <strong>个人多智能体桌面工作台（lany-agent-desktop）</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-4f46e5?style=flat-square" alt="License: MIT" />
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-0f172a?style=flat-square" alt="macOS | Windows | Linux" />
  <img src="https://img.shields.io/badge/Electron%20%2B%20React%2019%20%2B%20TypeScript-3b82f6?style=flat-square" alt="Tech Stack" />
  <img src="https://img.shields.io/badge/usage-personal%20learning%20%7C%20non--commercial-f59e0b?style=flat-square" alt="Personal learning / non-commercial" />
</p>

---

## 简介

**Lany Agent** 是基于开源项目（MIT License，上游基线提交 `cde7e227`）进行个人化二次开发的多智能体桌面工作台，支持以独立 Git Worktree / 文件夹工作区并行运行与编排 Claude Code、Codex、Gemini CLI、OpenCode 等主流 AI Coding Agents，内置 WebGL 终端、代码 Diff 审阅、内置浏览器、MCP 与 Skills 扩展能力。

## 用途声明

- 本项目是 **LanyXiaosheng 的个人学习 / 技术研究项目**，仅用于个人学习与本地实验，**不涉及任何商业用途**；不提供商业服务、技术支持，也不作任何明示或默示的担保。
- 本项目为非官方二次开发，与上游原作者及任何第三方公司、组织无隶属、合作或背书关系。
- 代码遵循原项目 MIT License；使用或分发时请遵守原项目许可与版权声明。如权利人认为本项目有不妥之处，请联系 lanyxiaosheng@gmail.com，会及时处理。

## 个人定制亮点（v1）

- **专属品牌与视觉识别**
  - 全新极简几何 `Lany Agent` 矢量 Logo（`resources/logo.svg`）与全套高清桌面图标（`.icns` / `.png` / `.ico` / macOS 菜单栏图标）
  - 内置 3 套可选应用图标：`Lany Obsidian`（曜石黑）、`Lany Titanium`（钛银浅色）、`Lany Indigo`（靛蓝版）
  - 独立 Bundle ID（`com.lany.agent` / 开发版 `com.lany.agent.dev`），与原版应用数据与钥匙串隔离
- **极简苹果 / Linear 风格主题系统**
  - 深色模式：冷灰曜石炭黑基底（`#0d1016` / `#171c26`）+ Linear 靛蓝与冰蓝高亮点缀
  - 浅色模式：冷灰白基底 + 深板岩墨色高对比排版
  - 优化中文系统字体栈（`Geist` + `SF Pro Text` + `PingFang SC` + `Hiragino Sans GB`）
- **开箱即用简体中文体验**
  - 默认界面语言为简体中文（仍可在设置中随时切换英文或其他语言）
  - 完整替换中英文界面词库、窗口标题与菜单中的品牌文案，保留所有 CLI 命令与占位符完整可用

## 手机端 Android APK（免费侧载，不上应用商店）

手机端（`mobile/`）不需要 Google Play：把仓库推送到 GitHub 后，在 Actions 里手动运行 **Mobile Android Sideload APK** 工作流，会免费构建可直接安装的 APK（公开仓库的 GitHub Actions 免费，首次构建约 10–15 分钟）：

1. 在 `mobile/app.json` 里递增 `expo.version` 和 `expo.android.versionCode` 后推送；
2. 仓库 Actions → **Mobile Android Sideload APK** → **Run workflow**；
3. 构建完成后在仓库 **Releases** 下载 `android-v<版本>` 的 `app-release.apk`，用手机浏览器下载或 `adb install -r app-release.apk` 安装（需允许"安装未知来源应用"）；
4. 应用内的"检查更新"会读取同一个 GitHub Release，后续发布新版本即可提示更新。

默认使用 Expo 公共 debug 签名，个人自用足够；想用自己的签名，在仓库 Secrets 里配置 `LANY_ANDROID_KEYSTORE_BASE64`、`LANY_ANDROID_KEYSTORE_PASSWORD`、`LANY_ANDROID_KEY_ALIAS`、`LANY_ANDROID_KEY_PASSWORD` 即可（生成方法见 `mobile/README.md`）。详细的签名与发布说明在 [mobile/README.md](./mobile/README.md)。

## 本地开发与构建

环境要求：Node.js 24+、`pnpm@12.18.0`

```bash
# 1. 安装依赖（如国内网络下载 Electron 较慢，可附加 ELECTRON_MIRROR）
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ pnpm install

# 2. 启动本地开发版
pnpm dev

# 3. 类型检查与全量前端/主进程构建
pnpm run tc:node
pnpm run tc:web
pnpm run build:electron-vite

# 4. 打包本地 macOS 应用（.app / .dmg）
pnpm run build:mac
```

## Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Author / Committer:** [LanyXiaosheng](https://github.com/LanyXiaosheng)
- **Reviewer:** [LanyXiaosheng](https://github.com/LanyXiaosheng)
- **Approver:** [LanyXiaosheng](https://github.com/LanyXiaosheng)

Each Windows release signing request is manually reviewed and approved by the approver above.

**Privacy statement:** This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. Lany Agent only connects to third-party services (such as AI providers, GitHub, and update endpoints) that the user configures or requests; optional telemetry is sent only after the user explicitly opts in.

## 致谢与许可

- 本项目基于上游开源项目 [stablyai/orca](https://github.com/stablyai/orca)（基线提交 `cde7e227`，MIT License）进行个人化二次开发，原项目版权归原作者所有。
- 本仓库的个人修改与新增内容版权归 LanyXiaosheng 所有，同样遵循 [MIT License](./LICENSE)，仅供个人学习使用，不涉及商业用途。
