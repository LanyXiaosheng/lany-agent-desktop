<h1 align="center">
  <img src="resources/build/icon.png" alt="Lany Agent" width="72" valign="middle" />
  <br />
  Lany Agent
</h1>

<p align="center">
  <strong>个人多智能体桌面工作台（lany-multi-agent-desktop）</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-4f46e5?style=flat-square" alt="License: MIT" />
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-0f172a?style=flat-square" alt="macOS | Windows | Linux" />
  <img src="https://img.shields.io/badge/Electron%20%2B%20React%2019%20%2B%20TypeScript-3b82f6?style=flat-square" alt="Tech Stack" />
</p>

---

## 简介

**Lany Agent** 是基于开源项目 [LanyXiaosheng/lany-multi-agent-desktop](https://github.com/LanyXiaosheng/lany-multi-agent-desktop)（MIT License）打造的个人多智能体桌面工作台，支持以独立 Git Worktree / 文件夹工作区并行运行与编排 Claude Code、Codex、Gemini CLI、OpenCode 等主流 AI Coding Agents，内置 WebGL 终端、代码 Diff 审阅、内置浏览器、MCP 与 Skills 扩展能力。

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

## 致谢与许可

本项目基于 [LanyXiaosheng/lany-multi-agent-desktop](https://github.com/LanyXiaosheng/lany-multi-agent-desktop)（上游提交 `cde7e227`）进行个人化二次开发，遵循原项目 [MIT License](./LICENSE)。
