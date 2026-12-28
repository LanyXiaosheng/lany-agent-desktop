import React from 'react'
import { Check, Moon, Sparkles, Sun } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { Button } from '@/components/ui/button'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import {
  findLanyPrismSuiteTheme,
  LANY_PRISM_SUITE_DARK_THEMES,
  LANY_PRISM_SUITE_LIGHT_THEMES,
  resolveLanyPrismSuiteSubtheme,
  type LanyPrismSuiteTheme
} from '@/lib/lany-prism-suite-themes'
import {
  setLanyPrismSuiteSubtheme,
  setLanyPrismSuiteTheme,
  useLanyPreferences
} from '@/lib/lany-preferences'

function buildPreviewRim(theme: LanyPrismSuiteTheme): string {
  const [s0 = '#4285F4', s1 = '#9B72CB', s2 = '#EA4335', s3 = '#FBBC04'] = theme.spectrum.stops
  return `linear-gradient(90deg, ${s0} 0%, ${s1} 36%, ${s2} 72%, ${s3} 100%)`
}

function PrismSuiteCardGrid({
  themes,
  activeThemeId,
  onPickTheme
}: {
  themes: readonly LanyPrismSuiteTheme[]
  activeThemeId: string | null
  onPickTheme: (theme: LanyPrismSuiteTheme) => void
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {themes.map((suiteTheme) => {
        const active = activeThemeId === suiteTheme.id
        const isFlagship = suiteTheme.tier === 'flagship'
        return (
          <button
            key={suiteTheme.id}
            type="button"
            aria-pressed={active}
            onClick={() => onPickTheme(suiteTheme)}
            className={cn(
              'cursor-pointer rounded-xl border p-2.5 text-left transition-colors',
              active ? 'border-ring bg-accent/40' : 'border-border hover:bg-accent/25'
            )}
          >
            <div
              className="relative flex h-12 overflow-hidden rounded-lg border"
              style={{
                backgroundColor: suiteTheme.colors.bg1,
                borderColor: suiteTheme.colors.hairlineStrong
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
                style={{ background: buildPreviewRim(suiteTheme) }}
              />
              <div
                className="w-1/3 border-r"
                style={{
                  backgroundColor: suiteTheme.colors.bg0,
                  borderColor: suiteTheme.colors.hairline
                }}
              />
              <div className="relative flex-1 space-y-1.5 p-2">
                <div
                  className="h-1.5 w-3/5 rounded"
                  style={{ backgroundColor: suiteTheme.colors.accent, opacity: 0.88 }}
                />
                <div
                  className="h-1.5 w-4/5 rounded"
                  style={{ backgroundColor: suiteTheme.colors.text, opacity: 0.22 }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-5"
                  style={{
                    background: `radial-gradient(85% 100% at 50% 100%, ${suiteTheme.colors.accentGlow}, transparent 75%)`
                  }}
                />
              </div>
            </div>

            <div className="mt-2 flex items-start justify-between gap-1.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="truncate text-[12.5px] font-medium text-foreground">
                    {suiteTheme.name}
                  </span>
                  {isFlagship ? (
                    <Sparkles className="size-3 shrink-0 text-muted-foreground" />
                  ) : null}
                </div>
                <div className="truncate text-[10.5px] text-muted-foreground">
                  {suiteTheme.nameEn}
                </div>
              </div>
              {active ? <Check className="mt-0.5 size-3.5 shrink-0 text-foreground" /> : null}
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                {suiteTheme.previewSwatches.map((swatch, idx) => (
                  <span
                    key={`${suiteTheme.id}-${idx}`}
                    className="size-2.5 rounded-full border border-border"
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
              {suiteTheme.subthemes ? (
                <span className="text-[10px] text-muted-foreground">
                  {suiteTheme.subthemes.length} 子主题
                </span>
              ) : null}
            </div>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Additive Prism Suite theme selector with both Light Prism studio themes and Dark
 * Orca Prism smoked-obsidian themes (including 14 flagship subthemes).
 */
export function LanyPrismSuiteSection({
  onThemeChange
}: {
  onThemeChange: (theme: GlobalSettings['theme']) => void
}): React.JSX.Element {
  const { prismSuiteTheme, prismSuiteSubtheme } = useLanyPreferences()
  const activeTheme = findLanyPrismSuiteTheme(prismSuiteTheme)
  const activeSubtheme = activeTheme
    ? resolveLanyPrismSuiteSubtheme(activeTheme, prismSuiteSubtheme)
    : null

  const handlePickTheme = (suiteTheme: LanyPrismSuiteTheme): void => {
    setLanyPrismSuiteTheme(suiteTheme.id)
    onThemeChange(suiteTheme.mode)
  }

  return (
    <SettingsGroup title="Orca Prism 主题套件">
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            6 款亮色工作室主题 + 9 款暗色熏黑曜石主题（含 14 子主题），点击自动切换明暗模式
          </span>
          {activeTheme ? (
            <Button
              type="button"
              variant="ghost-muted"
              size="xs"
              onClick={() => setLanyPrismSuiteTheme(null)}
            >
              返回基础表面
            </Button>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
            <Sun className="size-3.5" />
            <span>亮色光学主题 · Light Prism</span>
          </div>
          <PrismSuiteCardGrid
            themes={LANY_PRISM_SUITE_LIGHT_THEMES}
            activeThemeId={prismSuiteTheme}
            onPickTheme={handlePickTheme}
          />
        </div>

        <div className="space-y-2 border-t border-border pt-3.5">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
            <Moon className="size-3.5" />
            <span>暗色曜石主题 · Orca Prism</span>
          </div>
          <PrismSuiteCardGrid
            themes={LANY_PRISM_SUITE_DARK_THEMES}
            activeThemeId={prismSuiteTheme}
            onPickTheme={handlePickTheme}
          />
        </div>

        {activeTheme?.subthemes && activeTheme.subthemes.length > 0 ? (
          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-foreground">
                {activeTheme.name} · 旗舰子主题
              </span>
              <span className="text-[11px] text-muted-foreground">
                {activeSubtheme?.badge ?? activeSubtheme?.nameEn}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {activeTheme.subthemes.map((sub) => {
                const subActive = activeSubtheme?.id === sub.id
                return (
                  <button
                    key={sub.id}
                    type="button"
                    aria-pressed={subActive}
                    onClick={() => {
                      setLanyPrismSuiteSubtheme(sub.id)
                      onThemeChange(activeTheme.mode)
                    }}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors',
                      subActive
                        ? 'border-ring bg-accent/55 text-foreground'
                        : 'border-border text-muted-foreground hover:bg-accent/30 hover:text-foreground'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <div className="flex shrink-0 items-center -space-x-1">
                        {sub.swatches.slice(0, 3).map((color, idx) => (
                          <span
                            key={`${sub.id}-${idx}`}
                            className="size-2.5 rounded-full border border-background"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-medium text-foreground">
                          {sub.name}
                        </div>
                        {sub.badge ? (
                          <div className="truncate text-[10.5px] text-muted-foreground">
                            {sub.badge}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    {subActive ? <Check className="size-3.5 shrink-0 text-foreground" /> : null}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}
      </div>
    </SettingsGroup>
  )
}
