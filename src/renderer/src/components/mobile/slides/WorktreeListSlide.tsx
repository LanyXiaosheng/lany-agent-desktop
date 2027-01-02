import { cn } from '../../../lib/class-names'
import {
  Bot,
  ChevronDown,
  ChevronLeft,
  Clock,
  FolderGit2,
  Monitor,
  Pencil,
  Search,
  Settings,
  Wifi
} from 'lucide-react'

export function WorktreeListSlide({ tapping }: { tapping: boolean }): React.JSX.Element {
  return (
    <div className="mp-device-screen mp-alma-screen">
      {/* Lists Hub Header */}
      <div className="mp-hub-header">
        <div className="mp-hub-top-row">
          <div className="mp-glass-circle is-sm">
            <ChevronLeft className="mp-ico-14" />
          </div>
          <div className="mp-hub-host-pill">
            <span className="mp-status-dot is-green" />
            <span className="mp-hub-host-name">MacBook Pro</span>
            <ChevronDown className="mp-ico-11 mp-muted" />
            <Wifi className="mp-ico-11 mp-muted" />
          </div>
        </div>

        {/* Unified 3-Pillar Capsule: 智能体 | 工作区 | 桌面 */}
        <div className="mp-pillar-track">
          <div className="mp-pillar-item">
            <Bot className="mp-ico-12" />
            <span>智能体</span>
          </div>
          <div className="mp-pillar-item is-active">
            <FolderGit2 className="mp-ico-12" />
            <span>工作区</span>
          </div>
          <div className="mp-pillar-item">
            <Monitor className="mp-ico-12" />
            <span>桌面</span>
          </div>
        </div>

        {/* Compact Mode Toolbar */}
        <div className="mp-hub-toolbar">
          <div className="mp-mini-switch">
            <span className="mp-mini-chip is-active">
              <FolderGit2 className="mp-ico-10" />
              按工作区
            </span>
            <span className="mp-mini-chip">
              <Clock className="mp-ico-10" />
              按时间
            </span>
          </div>
          <span className="mp-active-filter">进行中 3</span>
        </div>
      </div>

      {/* Grouped Porcelain Workspace Cards */}
      <div className="mp-hub-scroll">
        <div className="mp-ws-card">
          <div className="mp-ws-card-head">
            <span className="mp-ws-icon-box">
              <FolderGit2 className="mp-ico-11" />
            </span>
            <div className="mp-ws-head-text">
              <div className="mp-ws-head-title">lany-agent-desktop</div>
              <div className="mp-ws-head-sub">feature-theme</div>
            </div>
            <span className="mp-amber-badge is-inline">1</span>
            <span className="mp-ws-count">2</span>
            <ChevronDown className="mp-ico-11 mp-muted" />
          </div>

          <div className={cn('mp-thread-row', tapping && 'is-tapping')}>
            <span className="mp-thread-spinner" />
            <div className="mp-thread-body">
              <div className="mp-thread-top">
                <span className="mp-thread-title">同步 PC 端最新手机预览</span>
                <span className="mp-chip-tag is-working">运行中</span>
                <span className="mp-thread-time">刚刚</span>
              </div>
              <div className="mp-thread-sub">Claude · 正在更新三屏高保真预览…</div>
            </div>
          </div>

          <div className="mp-thread-sep" />

          <div className="mp-thread-row">
            <span className="mp-thread-dot is-amber" />
            <div className="mp-thread-body">
              <div className="mp-thread-top">
                <span className="mp-thread-title">Lany Dive 灵动岛弹簧动画</span>
                <span className="mp-chip-tag is-needs">待处理</span>
                <span className="mp-thread-time">5分钟</span>
              </div>
              <div className="mp-thread-sub">Codex · Magpie 与 Ollama 联调完成</div>
            </div>
          </div>
        </div>

        <div className="mp-ws-card is-tall-only">
          <div className="mp-ws-card-head">
            <span className="mp-ws-icon-box">
              <FolderGit2 className="mp-ico-11" />
            </span>
            <div className="mp-ws-head-text">
              <div className="mp-ws-head-title">lany-mobile</div>
              <div className="mp-ws-head-sub">mobile-ui</div>
            </div>
            <span className="mp-ws-count">2</span>
            <ChevronDown className="mp-ico-11 mp-muted" />
          </div>

          <div className="mp-thread-row">
            <span className="mp-thread-dot is-green" />
            <div className="mp-thread-body">
              <div className="mp-thread-top">
                <span className="mp-thread-title">智能体与工作区统一重构</span>
                <span className="mp-thread-time">12分钟</span>
              </div>
              <div className="mp-thread-sub">单行报错胶囊 · 14/14 单测通过</div>
            </div>
          </div>
        </div>
      </div>

      {/* Minimal Floating Corner Buttons */}
      <div className="mp-hub-corners">
        <div className="mp-hub-corner-left">
          <div className="mp-glass-circle is-sm">
            <Settings className="mp-ico-13" />
          </div>
          <div className="mp-glass-circle is-sm">
            <Search className="mp-ico-13" />
          </div>
        </div>
        <div className="mp-compose-fab">
          <Pencil className="mp-ico-13" />
        </div>
      </div>
    </div>
  )
}
