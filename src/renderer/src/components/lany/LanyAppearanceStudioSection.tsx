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
import {
  setLanyPrismAsciiMatrixEnabled,
  setLanyPrismBackdropEnabled,
  setLanyPrismClickFxEnabled,
  setLanyPrismMascotsEnabled,
  setLanyPrismRimLightEnabled,
  useLanyPrismEffects
} from '@/lib/lany-prism-effects'
import { LanyPrismSuiteSection } from './LanyPrismSuiteSection'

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
  const { themePreset, prismSurface, botDensity, prismOptics, prismSuiteTheme } =
    useLanyPreferences()
  const effects = useLanyPrismEffects()
  const isSuiteActive = prismSuiteTheme !== null
  const isMinimalActive = !isSuiteActive && (!prismOptics || prismSurface === 'minimal')

  return (
    <>
      <SettingsGroup title="Obsidian Prism 光学表面">
        <div className="space-y-3.5 px-5 py-4">
          <div className="grid grid-cols-2 gap-3">
            {LANY_PRISM_SURFACES.map((surface) => {
              const active =
                !isSuiteActive &&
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
              {isSuiteActive
                ? '当前已启用 Orca Prism 主题套件，点击上方卡片可随时切回基础表面'
                : theme === 'system'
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

      <LanyPrismSuiteSection onThemeChange={onThemeChange} />

      <SettingsGroup title="工作台与 Prism 动效引擎">
        <SettingsSwitchRow
          label="主题交互像素 / 精灵宠物（L1/L2/L3）"
          description="启用原生 Obsidian Prism 物理像素蟹猫、L2 像素角色与 L3 旗舰动画精灵，支持拖拽、堆叠与点击互动。"
          checked={effects.mascots}
          onChange={setLanyPrismMascotsEnabled}
        />
        <SettingsSwitchRow
          label="WebGL2 底部呼吸极光"
          description="在输入栏下方呈现柔和克制的呼吸地平线极光氛围。"
          checked={effects.backdrop}
          onChange={setLanyPrismBackdropEnabled}
        />
        <SettingsSwitchRow
          label="ASCII 跳动字符矩阵背景"
          description="默认关闭以保持正文纯净；开启后在画布背景显示交互式 ASCII 字符水波纹。"
          checked={effects.asciiMatrix}
          onChange={setLanyPrismAsciiMatrixEnabled}
        />
        <SettingsSwitchRow
          label="300Hz 输入栏光谱流光"
          description="启用原生 300Hz 光谱边框画布与旗舰主题专属输入栏框架。"
          checked={effects.rimLight}
          onChange={setLanyPrismRimLightEnabled}
        />
        <SettingsSwitchRow
          label="主题点击特效 & 平滑光标"
          description="启用主题专属点击波纹/斩击/黑墙故障特效与丝滑过渡输入光标。"
          checked={effects.clickFx}
          onChange={setLanyPrismClickFxEnabled}
        />
        <SettingsSwitchRow
          label="Obsidian Prism 光学层"
          description="启用基础表面的磨砂微光面板、受光顶边与推理轨迹竖线。"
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
