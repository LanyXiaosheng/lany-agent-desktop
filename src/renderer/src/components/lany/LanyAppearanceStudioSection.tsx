import React from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { SettingsSwitchRow } from '@/components/settings/form-controls/SettingsFormControls'
import { Button } from '@/components/ui/button'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import {
  LANY_PRISM_ACCENTS,
  LANY_PRISM_SURFACES,
  setLanyBotDensity,
  setLanyPrismOptics,
  setLanyPrismSurface,
  setLanyThemePreset,
  useLanyPreferences
} from '@/lib/lany-preferences'

/**
 * Obsidian Prism & Lany Appearance controls embedded at the top of Settings -> Appearance.
 */
export function LanyAppearanceStudioSection({
  theme,
  onThemeChange
}: {
  theme: GlobalSettings['theme']
  onThemeChange: (theme: GlobalSettings['theme']) => void
}): React.JSX.Element {
  const { themePreset, prismSurface, botDensity, prismOptics } = useLanyPreferences()
  const isMinimalActive = !prismOptics || prismSurface === 'minimal'

  return (
    <>
      <SettingsGroup title="Obsidian Prism 光学表面">
        <div className="space-y-3.5 px-5 py-4">
          <div className="grid grid-cols-2 gap-3">
            {LANY_PRISM_SURFACES.map((surface) => {
              const active =
                !isMinimalActive &&
                prismSurface === surface.id &&
                (theme === surface.mode || theme === 'system')
              const isDarkPreview = surface.mode === 'dark'
              return (
                <button
                  key={surface.id}
                  type="button"
                  onClick={() => {
                    setLanyPrismSurface(surface.id)
                    onThemeChange(surface.mode)
                  }}
                  aria-pressed={active}
                  className={cn(
                    'cursor-pointer rounded-xl border p-3 text-left transition-colors',
                    active ? 'border-ring bg-accent/35' : 'border-border hover:bg-accent/30'
                  )}
                >
                  <div
                    className={cn(
                      'relative flex h-14 overflow-hidden rounded-lg border',
                      isDarkPreview ? 'border-white/10' : 'border-black/10'
                    )}
                    style={{ backgroundColor: surface.canvasBg }}
                  >
                    <div
                      className={cn(
                        'w-1/3 border-r',
                        isDarkPreview ? 'border-white/6' : 'border-black/6'
                      )}
                      style={{ backgroundColor: surface.sidebarBg }}
                    />
                    <div className="relative flex-1 space-y-1.5 p-2">
                      <div
                        className={cn(
                          'h-1.5 w-1/2 rounded',
                          isDarkPreview ? 'bg-white/28' : 'bg-black/16'
                        )}
                      />
                      <div
                        className={cn(
                          'h-1.5 w-3/4 rounded opacity-60',
                          isDarkPreview ? 'bg-white/22' : 'bg-black/14'
                        )}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-5"
                        style={{
                          background: `radial-gradient(80% 100% at 50% 100%, ${surface.glowColor}, transparent 75%)`
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-foreground">
                        {surface.title}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {surface.subtitle}
                      </div>
                    </div>
                    {active ? <Check className="size-3.5 shrink-0 text-foreground" /> : null}
                  </div>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {theme === 'system'
                ? '跟随系统自动切换对应冷暖 Prism 表面'
                : isMinimalActive
                  ? '当前为纯净极简表面（无光学折射层）'
                  : '选择表面会同步切换深浅色与光学折射层'}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant={isMinimalActive ? 'secondary' : 'ghost-muted'}
                size="xs"
                aria-pressed={isMinimalActive}
                onClick={() => setLanyPrismSurface('minimal')}
              >
                纯净极简
              </Button>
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
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="text-[12px] font-medium text-muted-foreground">Prism 折射点缀色</div>
            <div className="grid grid-cols-5 gap-2">
              {LANY_PRISM_ACCENTS.map((accent) => {
                const active = themePreset === accent.id
                return (
                  <button
                    key={accent.id}
                    type="button"
                    onClick={() => setLanyThemePreset(accent.id)}
                    aria-pressed={active}
                    className={cn(
                      'flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[12px] font-medium transition-colors',
                      active
                        ? 'border-ring bg-accent/60 text-foreground'
                        : 'border-border text-muted-foreground hover:bg-accent/40 hover:text-foreground'
                    )}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: accent.swatch }}
                    />
                    <span className="truncate">{accent.title}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup title="工作台">
        <SettingsSwitchRow
          label="Obsidian Prism 光学层"
          description="启用磨砂微光面板、受光顶边、地平线折射氛围与推理轨迹竖线。"
          checked={prismOptics && prismSurface !== 'minimal'}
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
