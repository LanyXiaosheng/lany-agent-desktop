import React from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { SettingsSwitchRow } from '@/components/settings/form-controls/SettingsFormControls'
import { Button } from '@/components/ui/button'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import {
  setLanyBotDensity,
  setLanyPrismOptics,
  setLanyThemePreset,
  useLanyPreferences,
  type LanyThemePreset
} from '@/lib/lany-preferences'

const PRESETS: readonly {
  id: LanyThemePreset
  title: string
  swatch: string
}[] = [
  { id: 'mono', title: '纯粹单色', swatch: '#27272a' },
  { id: 'indigo', title: '靛蓝星芒', swatch: '#6366f1' },
  { id: 'acid', title: 'Lany 酸绿', swatch: '#cfff00' }
]

const THEME_CARDS: readonly {
  id: 'light' | 'dark'
  title: string
  previewClassName: string
  railClassName: string
  lineClassName: string
}[] = [
  {
    id: 'light',
    title: '云白纸面（浅色）',
    previewClassName: 'border-black/10 bg-white',
    railClassName: 'border-r border-black/5 bg-[#f7f7f8]',
    lineClassName: 'bg-black/15'
  },
  {
    id: 'dark',
    title: '暖中性深石墨（深色）',
    previewClassName: 'border-white/10 bg-[#0e0f12]',
    railClassName: 'border-r border-white/5 bg-[#131418]',
    lineClassName: 'bg-white/25'
  }
]

/**
 * Visual Lany Appearance & Workspace Style controls embedded at the top of Settings -> Appearance.
 */
export function LanyAppearanceStudioSection({
  theme,
  onThemeChange
}: {
  theme: GlobalSettings['theme']
  onThemeChange: (theme: GlobalSettings['theme']) => void
}): React.JSX.Element {
  const { themePreset, botDensity, prismOptics } = useLanyPreferences()

  return (
    <>
      <SettingsGroup title="Lany 工作台风格">
        <div className="space-y-3 px-5 py-4">
          <div className="grid grid-cols-2 gap-3">
            {THEME_CARDS.map((card) => {
              const active = theme === card.id
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onThemeChange(card.id)}
                  aria-pressed={active}
                  className={cn(
                    'cursor-pointer rounded-xl border p-3.5 text-left transition-colors',
                    active ? 'border-ring' : 'border-border hover:bg-accent/40'
                  )}
                >
                  <div
                    className={cn(
                      'flex h-14 overflow-hidden rounded-lg border',
                      card.previewClassName
                    )}
                  >
                    <div className={cn('w-1/3', card.railClassName)} />
                    <div className="flex-1 space-y-1 p-2">
                      <div className={cn('h-1.5 w-1/2 rounded', card.lineClassName)} />
                      <div className={cn('h-1.5 w-3/4 rounded opacity-60', card.lineClassName)} />
                    </div>
                  </div>
                  <div className="mt-2 text-[13px] font-medium text-foreground">{card.title}</div>
                </button>
              )
            })}
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              {theme === 'system' ? '当前跟随系统深浅色' : '浅色与深色卡片会立即应用'}
            </span>
            <Button
              type="button"
              variant={theme === 'system' ? 'secondary' : 'ghost-muted'}
              size="xs"
              aria-pressed={theme === 'system'}
              onClick={() => onThemeChange('system')}
            >
              跟随系统
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {PRESETS.map((preset) => {
              const active = themePreset === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setLanyThemePreset(preset.id)}
                  aria-pressed={active}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] font-medium transition-colors',
                    active
                      ? 'border-ring bg-accent/60 text-foreground'
                      : 'border-border text-muted-foreground hover:bg-accent/40 hover:text-foreground'
                  )}
                >
                  <span
                    className="size-3 shrink-0 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.swatch }}
                  />
                  <span className="truncate">{preset.title}</span>
                  {active ? <Check className="ml-auto size-3 shrink-0" /> : null}
                </button>
              )
            })}
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup title="工作台">
        <SettingsSwitchRow
          label="棱镜光学层"
          description="给窗格与输入框加上受光描边、左上方向渐变与焦点光晕，跟随当前主题取色。"
          checked={prismOptics}
          onChange={setLanyPrismOptics}
        />
        <SettingsSwitchRow
          label="紧凑智能体列表"
          description="收起侧栏智能体的次级状态行，单屏展示更多智能体。"
          checked={botDensity === 'compact'}
          onChange={(checked) => setLanyBotDensity(checked ? 'compact' : 'standard')}
        />
      </SettingsGroup>
    </>
  )
}
