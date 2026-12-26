import { useEffect, useState, type ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../ui/tooltip'
import { X } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { BreadcrumbButton } from '../../ui/breadcrumb-button'
import { Button } from '../../ui/button'

type SettingsHeaderProps = {
  navigationToggle?: ReactNode
  groupTitle?: string
  title: string
  subPageTitle?: string
  hostPicker?: ReactNode
  /** The pane scroller; the header's hairline shows only once it scrolls under the header. */
  scrollElement?: HTMLElement | null
  /** The root crumb: back to the top-level Settings overview. */
  onRoot?: () => void
  /** The group crumb: back to the section group overview (e.g. Project Settings). */
  onGroup?: () => void
  /** The middle crumb: back from a sub-page to its section. */
  onParent: () => void
  onClose: () => void
}

export function SettingsHeader({
  navigationToggle,
  groupTitle,
  title,
  subPageTitle,
  hostPicker,
  scrollElement,
  onRoot,
  onGroup,
  onParent,
  onClose
}: SettingsHeaderProps): React.JSX.Element {
  const t = useTranslate()
  const scrolled = useIsScrolledPastTop(scrollElement)
  const closeLabel = t('settings.breadcrumb.close', 'Close settings')
  const rootLabel = t('settings.breadcrumb.settings', 'Settings')
  const separator = (
    <span aria-hidden className="shrink-0 select-none text-muted-foreground/70">
      /
    </span>
  )
  // A page's own 18px heading names it at rest; the crumb takes over once that heading scrolls away.
  const showPageCrumb = Boolean(groupTitle || subPageTitle) || (scrolled && title !== rootLabel)
  return (
    <header
      data-settings-header=""
      className={cn(
        // A border and padding round differently at fractional zoom.
        'relative flex h-(--settings-header-height) shrink-0 items-center gap-2 border-b border-transparent px-4 text-[13px] transition-colors @container/header',
        // Start the divider layer 8px above the header's bottom so it lands on a device pixel at
        // 125%, 150% and 175% scale.
        'after:pointer-events-none after:absolute after:inset-x-0 after:top-[calc(var(--settings-header-height)-8px)] after:h-2 after:border-b after:border-border after:transition-opacity after:will-change-[opacity]',
        navigationToggle && 'px-3',
        !scrolled && 'after:opacity-0'
      )}
    >
      {navigationToggle}
      <nav
        aria-label={t('settings.breadcrumb.label', 'Settings breadcrumb')}
        className="flex min-w-0 items-center gap-2"
      >
        {showPageCrumb ? (
          <span
            className={cn(
              'flex shrink-0 items-center gap-2',
              (subPageTitle || groupTitle) && '@max-2xl/header:hidden'
            )}
          >
            {/* A top-level page keeps the crumb as its way back to the overview; its own 18px heading names it. */}
            {onRoot ? (
              <BreadcrumbButton onClick={onRoot}>{rootLabel}</BreadcrumbButton>
            ) : (
              <span
                aria-current={showPageCrumb ? undefined : 'page'}
                className="font-medium text-muted-foreground"
              >
                {rootLabel}
              </span>
            )}
            {separator}
          </span>
        ) : null}
        {groupTitle ? (
          <span
            className={cn(
              'flex min-w-0 items-center gap-2',
              subPageTitle && '@max-3xl/header:hidden'
            )}
          >
            {onGroup ? (
              <BreadcrumbButton onClick={onGroup}>{groupTitle}</BreadcrumbButton>
            ) : (
              <span className="truncate text-muted-foreground">{groupTitle}</span>
            )}
            {separator}
          </span>
        ) : null}
        {subPageTitle ? (
          <>
            <BreadcrumbButton className="max-w-[50%]" onClick={onParent}>
              {title}
            </BreadcrumbButton>
            {separator}
          </>
        ) : null}
        {showPageCrumb ? (
          <span aria-current="page" className="truncate font-medium">
            {subPageTitle ?? title}
          </span>
        ) : null}
      </nav>
      <div className="ml-auto flex min-w-0 items-center gap-2">{hostPicker}</div>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost-muted"
            size="icon-sm"
            className="rounded-[8px]"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <X className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{closeLabel}</TooltipContent>
      </Tooltip>
    </header>
  )
}

function useIsScrolledPastTop(element: HTMLElement | null | undefined): boolean {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    if (!element) {
      setScrolled(false)
      return
    }
    const update = (): void => setScrolled(element.scrollTop > 0)
    update()
    element.addEventListener('scroll', update, { passive: true })
    return () => element.removeEventListener('scroll', update)
  }, [element])
  return scrolled
}
