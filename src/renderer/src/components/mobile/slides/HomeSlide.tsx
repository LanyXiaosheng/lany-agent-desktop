import { cn } from '../../../lib/class-names'
import { LanySigilAvatar } from '../../bots/LanySigilAvatar'
import {
  AlertTriangle,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  MessageSquare,
  Plus,
  Timer,
  Wrench
} from 'lucide-react'

export function HomeSlide({ tapping }: { tapping: boolean }): React.JSX.Element {
  return (
    <div className="mp-device-screen mp-alma-screen">
      {/* Top Floating Chrome: Personal Home 1v1 Agent */}
      <div className="mp-alma-personal-top">
        <div className={cn('mp-glass-circle mp-badge-anchor', tapping && 'is-tapping')}>
          <MessageSquare className="mp-ico-14" />
          <span className="mp-amber-badge">2</span>
        </div>

        <div className="mp-alma-center-stack">
          <div className="mp-alma-avatar-ring">
            <LanySigilAvatar mascotId="A1" seed="lany-mobile-preview" className="size-8" />
          </div>
          <div className="mp-seg-pill">
            <span className="mp-seg-item is-active">对话</span>
            <span className="mp-seg-item">
              今日
              <span className="mp-seg-dot" />
            </span>
            <span className="mp-seg-item">例行任务</span>
          </div>
        </div>

        <div className="mp-alma-right-circles">
          <div className="mp-glass-circle">
            <Timer className="mp-ico-14" />
          </div>
          <div className="mp-glass-circle">
            <Ellipsis className="mp-ico-14" />
          </div>
        </div>
      </div>

      {/* Porcelain Chat Stream */}
      <div className="mp-alma-chat-body">
        <div className="mp-chat-user-row">
          <div className="mp-chat-user-bubble">帮我同步最新的移动端界面，把报错卡片也精简一下</div>
        </div>

        <div className="mp-chat-trace-row">
          <Wrench className="mp-ico-11" />
          <span>使用了 6 个工具 · 4s</span>
          <ChevronRight className="mp-ico-11" />
        </div>

        <div className="mp-chat-reply-card">
          <p className="mp-chat-reply-text">
            已把移动端重构为 <strong>智能体 / 工作区 / 桌面</strong> 三段空间，并将大段 CLI
            警告与接口报错收敛为单行可展开胶囊。
          </p>
        </div>

        {/* Compact Single-Row Expandable Notice Capsule (v0.0.83) */}
        <div className="mp-compact-notice is-warn">
          <AlertTriangle className="mp-ico-12 mp-tone-warn" />
          <span className="mp-compact-notice-text">Codex 配置提示 · 忽略了 2 项未识别配置</span>
          <span className="mp-compact-notice-more">
            详情
            <ChevronRight className="mp-ico-10" />
          </span>
        </div>

        <div className="mp-chat-meta-row">
          <span>用时 12s · 09:20</span>
        </div>

        <div className="mp-chat-user-row is-tall-only">
          <div className="mp-chat-user-bubble">切到工作区看看当前运行中的线程</div>
        </div>
      </div>

      {/* Floating Frosted Composer */}
      <div className="mp-alma-composer-wrap">
        <div className="mp-alma-composer">
          <div className="mp-composer-placeholder">给智能体发消息…</div>
          <div className="mp-composer-bar">
            <span className="mp-composer-icon">
              <Plus className="mp-ico-13" />
            </span>
            <span className="mp-composer-icon">
              <Ellipsis className="mp-ico-13" />
            </span>
            <span className="mp-composer-model">
              DeepSeek V4.1
              <ChevronDown className="mp-ico-10" />
            </span>
            <span className="mp-composer-spacer" />
            <span className="mp-composer-tokens">24K</span>
            <span className="mp-composer-send">
              <ArrowUp className="mp-ico-13" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
