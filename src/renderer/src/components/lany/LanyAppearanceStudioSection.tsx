import React from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { Switch } from '@/components/ui/switch'
import { LanyBrandMark } from './LanyBrandMark'
import {
  setLanyBotDensity,
  setLanyCleanMode,
  setLanyThemePreset,
  useLanyPreferences,
  type LanyThemePreset
} from '@/lib/lany-preferences'

const PRESETS: readonly {
  id: LanyThemePreset
  title: string
  subtitle: string
  swatch: string
}[] = [
  { id: 'mono', title: '纯粹单色', subtitle: '极致克制黑白灰', swatch: '#27272a' },
  { id: 'indigo', title: '靛蓝星芒', subtitle: 'Linear 冷静精密', swatch: '#6366f1' },
  { id: 'acid', title: 'Lany 酸绿', subtitle: '个人实验室签名', swatch: '#cfff00' }
]

/**
 * Visual Lany Appearance & Workspace Style controls embedded at the top of Settings -> Appearance.
 */
export function LanyAppearanceStudioSection(): React.JSX.Element {
  const { themePreset, cleanMode, botDensity } = useLanyPreferences()

  return (
    <SettingsGroup title="Lany 工作台风格">
      <div className="space-y-4 px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <LanyBrandMark className="size-3.5" />
              <span>极简 Agent 模式（Codex / Antigravity 风格）</span>
            </div>
            <p className="text-settings-detail text-muted-foreground">
              收起左侧双栏图标轨、底部状态栏与侧栏搜索框，以对话和居中 ⌘K 检索为核心。
            </p>
          </div>
          <Switch
            checked={cleanMode}
            onCheckedChange={setLanyCleanMode}
            aria-label="极简 Agent 模式"
          />
        </div>

        <div className="border-t border-border/70 pt-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">星芒与焦点点缀色</span>
            <span className="text-xs text-muted-foreground">深浅主题自动适配</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PRESETS.map((preset) => {
              const active = themePreset === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setLanyThemePreset(preset.id)}
                  aria-pressed={active}
                  className={cn(
                    'flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer',
                    active
                      ? 'border-ring bg-accent/60 text-foreground'
                      : 'border-border/80 bg-transparent text-muted-foreground hover:bg-accent/40 hover:text-foreground'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="size-3.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-foreground">
                        {preset.title}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {preset.subtitle}
                      </span>
                    </span>
                  </span>
                  {active ? <Check className="size-3.5 shrink-0 text-foreground" /> : null}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border/70 pt-3.5">
          <div className="min-w-0 space-y-0.5">
            <div className="text-sm font-medium text-foreground">紧凑智能体列表</div>
            <p className="text-settings-detail text-muted-foreground">
              收起侧栏智能体的次级状态行，单屏展示更多智能体。
            </p>
          </div>
          <Switch
            checked={botDensity === 'compact'}
            onCheckedChange={(checked) => setLanyBotDensity(checked ? 'compact' : 'standard')}
            aria-label="紧凑智能体列表"
          />
        </div>
      </div>
    </SettingsGroup>
  )
}
