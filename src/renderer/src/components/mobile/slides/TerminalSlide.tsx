import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Ellipsis,
  GitBranch,
  Maximize2,
  Mic,
  Plus,
  Sparkles
} from 'lucide-react'

export function TerminalSlide(): React.JSX.Element {
  return (
    <div className="mp-device-screen mp-alma-screen">
      {/* Floating Double-Line Workspace Header */}
      <div className="mp-session-float-top">
        <div className="mp-glass-circle is-sm">
          <ChevronLeft className="mp-ico-14" />
        </div>

        <div className="mp-session-title-pill">
          <div className="mp-session-pill-row1">
            <span>mobile-ui</span>
            <ChevronDown className="mp-ico-10 mp-muted" />
          </div>
          <div className="mp-session-pill-row2">
            <span className="mp-status-dot is-green" />
            <span>运行中 · lany-mobile</span>
          </div>
        </div>

        <div className="mp-glass-circle is-sm">
          <Ellipsis className="mp-ico-14" />
        </div>
      </div>

      {/* Parent Thread Source Pill */}
      <div className="mp-source-pill-wrap">
        <div className="mp-source-pill">
          <span>↳ 由「产品」派发</span>
          <ChevronRight className="mp-ico-10" />
        </div>
      </div>

      {/* Workspace Transcript: Collapsed Trace + Expandable Table Card + Compact Error */}
      <div className="mp-alma-chat-body is-compact">
        <div className="mp-chat-trace-row">
          <Sparkles className="mp-ico-11" />
          <span>已思考 · 使用了 4 个工具 5s</span>
          <ChevronRight className="mp-ico-11" />
        </div>

        {/* Expandable Porcelain Table Card (v0.0.82) */}
        <div className="mp-table-card">
          <div className="mp-table-card-head">
            <span>表格</span>
            <Maximize2 className="mp-ico-10 mp-muted" />
          </div>
          <div className="mp-table-grid">
            <div className="mp-table-row is-head">
              <span>模块</span>
              <span>状态</span>
              <span>耗时</span>
            </div>
            <div className="mp-table-row">
              <span>工作区列表</span>
              <span className="mp-ok-text">已同步</span>
              <span className="mp-muted">0.4s</span>
            </div>
            <div className="mp-table-row">
              <span>报错胶囊</span>
              <span className="mp-ok-text">已收敛</span>
              <span className="mp-muted">0.2s</span>
            </div>
            <div className="mp-table-row">
              <span>语音镜像</span>
              <span className="mp-ok-text">35× 提速</span>
              <span className="mp-muted">1.1s</span>
            </div>
          </div>
        </div>

        {/* Compact Error Capsule Example */}
        <div className="mp-compact-notice is-err">
          <AlertCircle className="mp-ico-12 mp-tone-err" />
          <span className="mp-compact-notice-text">API 403 · 网关限流已自动重试</span>
          <span className="mp-compact-notice-more">
            详情
            <ChevronRight className="mp-ico-10" />
          </span>
        </div>

        <div className="mp-chat-meta-row">
          <span>用时 18s · 09:21</span>
          <Copy className="mp-ico-10" />
          <Ellipsis className="mp-ico-10" />
        </div>
      </div>

      {/* Bottom Floating Workspace Status Strip + Composer */}
      <div className="mp-alma-composer-wrap">
        <div className="mp-status-strip">
          <div className="mp-status-capsule">
            <GitBranch className="mp-ico-10" />
            <span>mobile-ui · 运行中</span>
            <ChevronRight className="mp-ico-10 mp-muted" />
          </div>
          <div className="mp-status-capsule">
            <span>3 条线程</span>
            <ChevronRight className="mp-ico-10 mp-muted" />
          </div>
        </div>

        <div className="mp-alma-composer">
          <div className="mp-composer-placeholder">继续在工作区对话…</div>
          <div className="mp-composer-bar">
            <span className="mp-composer-icon">
              <Plus className="mp-ico-13" />
            </span>
            <span className="mp-composer-icon">
              <Ellipsis className="mp-ico-13" />
            </span>
            <span className="mp-composer-model">
              Claude 4.5
              <ChevronDown className="mp-ico-10" />
            </span>
            <span className="mp-composer-spacer" />
            <span className="mp-composer-tokens">42K</span>
            <span className="mp-composer-send">
              <Mic className="mp-ico-12" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
