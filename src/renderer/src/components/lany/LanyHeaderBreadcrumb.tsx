import { cn } from '@/lib/class-names'

/** Design v8 single-row header identity breadcrumb: `Parent` or `Parent / Child`. */
export function LanyHeaderBreadcrumb({
  parent,
  child,
  onActivate,
  className
}: {
  parent: string
  child?: string
  onActivate?: () => void
  className?: string
}): React.JSX.Element {
  const showChild = Boolean(child && child.trim().length > 0 && child.trim() !== parent.trim())
  const content = (
    <>
      <span className="shrink-0 font-semibold tracking-tight text-foreground">{parent}</span>
      {showChild ? (
        <>
          <span aria-hidden className="shrink-0 text-muted-foreground/50">
            /
          </span>
          <span className="truncate font-normal text-muted-foreground">{child}</span>
        </>
      ) : null}
    </>
  )
  if (onActivate) {
    return (
      <button
        type="button"
        data-lany-header-breadcrumb=""
        onClick={onActivate}
        className={cn(
          'flex min-w-0 cursor-pointer items-center gap-2 text-left text-[13px] leading-none [-webkit-app-region:no-drag]',
          className
        )}
      >
        {content}
      </button>
    )
  }
  return (
    <div
      data-lany-header-breadcrumb=""
      className={cn('flex min-w-0 items-center gap-2 text-[13px] leading-none', className)}
    >
      {content}
    </div>
  )
}
