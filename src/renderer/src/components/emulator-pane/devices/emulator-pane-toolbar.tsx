import { STRIP_TINTED_TOOLBAR_CLASS } from '@/components/tab-group/panel/tab-group-frame'
import { Home, Power, RotateCw, Smartphone } from 'lucide-react'
import { EmulatorDevicePicker } from './emulator-device-picker'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import type { SimulatorDeviceRow } from '../session/emulator-pane-types'
import { useTranslate } from '@/i18n/use-translate'

type EmulatorPaneToolbarProps = {
  displayName: string
  isLive: boolean
  loading: boolean
  devices: SimulatorDeviceRow[]
  selectedUdid: string | null
  serverLabel: string | null
  onSelectDevice: (udid: string) => void
  onAttach: () => void
  onShutdown: () => void
  onHome: () => void
  onRotate: () => void
}

export function EmulatorPaneToolbar({
  displayName,
  isLive,
  loading,
  devices,
  selectedUdid,
  serverLabel,
  onSelectDevice,
  onAttach,
  onShutdown,
  onHome,
  onRotate
}: EmulatorPaneToolbarProps) {
  const t = useTranslate()
  // Show preview/control connection state rather than CoreSimulator boot state.
  const statusLabel = isLive
    ? t('auto.components.emulator.pane.emulator.pane.toolbar.statusConnected', 'Connected')
    : loading
      ? t('auto.components.emulator.pane.emulator.pane.toolbar.868c0f2938', 'Working…')
      : t('auto.components.emulator.pane.emulator.pane.toolbar.statusNotConnected', 'Not connected')
  const statusDotClassName = isLive
    ? 'bg-emerald-500'
    : loading
      ? 'bg-amber-500 animate-pulse'
      : 'bg-muted-foreground/45'
  const statusPillClassName = isLive
    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
    : loading
      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
      : 'bg-muted text-muted-foreground'

  return (
    <div
      data-lany-emulator-toolbar="true"
      className={`@container flex h-10 shrink-0 items-center gap-2 px-3 ${STRIP_TINTED_TOOLBAR_CLASS}`}
    >
      <Smartphone className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate text-[13px] font-medium tracking-[-0.01em]">{displayName}</span>
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium @max-xs:hidden',
          statusPillClassName
        )}
      >
        <span className={cn('size-1.5 shrink-0 rounded-full', statusDotClassName)} aria-hidden />
        {statusLabel}
      </span>
      <div className="flex-1" />
      <EmulatorDevicePicker
        devices={devices}
        selectedUdid={selectedUdid}
        serverLabel={serverLabel}
        onSelectDevice={onSelectDevice}
        disabled={loading}
      />
      <div className="inline-flex shrink-0 items-center gap-0.5 rounded-[8px] border border-border/80 bg-background/70 p-0.5 shadow-[0_1px_2px_rgb(15_23_42/0.03)]">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 gap-1 rounded-[6px] px-2 text-xs font-normal text-foreground/85 hover:bg-accent hover:text-foreground"
              onClick={onRotate}
              disabled={!isLive || loading}
              aria-label={t(
                'auto.components.emulator.pane.emulator.pane.toolbar.6bd8dff42a',
                'Rotate'
              )}
            >
              <RotateCw className="size-3.5" />
              <span className="hidden @xl:inline">
                {t('auto.components.emulator.pane.emulator.pane.toolbar.6bd8dff42a', 'Rotate')}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={4}>
            {t('auto.components.emulator.pane.emulator.pane.toolbar.6bd8dff42a', 'Rotate')}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="size-6 rounded-[6px] text-foreground/80 hover:bg-accent hover:text-foreground"
              onClick={onHome}
              disabled={!isLive || loading}
              aria-label={t(
                'auto.components.emulator.pane.emulator.pane.toolbar.e7a0d1897e',
                'Home'
              )}
            >
              <Home className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={4}>
            {t('auto.components.emulator.pane.emulator.pane.toolbar.e7a0d1897e', 'Home')}
          </TooltipContent>
        </Tooltip>
        {isLive ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="size-6 rounded-[6px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={onShutdown}
                disabled={loading}
                aria-label={t(
                  'auto.components.emulator.pane.emulator.pane.toolbar.06e10d7356',
                  'Shut down emulator'
                )}
              >
                <Power className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={4}>
              {t(
                'auto.components.emulator.pane.emulator.pane.toolbar.06e10d7356',
                'Shut down emulator'
              )}
            </TooltipContent>
          </Tooltip>
        ) : (
          <Button
            type="button"
            size="sm"
            variant={loading ? 'ghost' : 'default'}
            className={cn('h-6 rounded-[6px] px-2 text-xs', loading && 'text-muted-foreground')}
            onClick={onAttach}
            disabled={
              loading ||
              devices.length === 0 ||
              devices.find((device) => device.udid === selectedUdid)?.isAvailable === false
            }
          >
            {loading
              ? t('auto.components.emulator.pane.emulator.pane.toolbar.868c0f2938', 'Working…')
              : t('auto.components.emulator.pane.emulator.pane.toolbar.81b3571a07', 'Connect')}
          </Button>
        )}
      </div>
    </div>
  )
}
